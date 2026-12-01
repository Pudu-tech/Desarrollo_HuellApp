"""HuellApp · Pruebas de permisos y proyecciones de los catálogos de asignaciones.

RESPONSABILIDADES
------------------------------------------------------------
- Verificar permisos y proyecciones de los catálogos de asignaciones mediante casos de regresión.

ESTADO ACTUAL
------------------------------------------------------------
- Suite local basada en unittest y colaboradores simulados.

SECURITY
------------------------------------------------------------
Utiliza simulaciones de los servicios externos. No introducir credenciales
reales ni ejecutar estas pruebas contra datos de producción.
"""
import unittest
from datetime import date, time
from types import SimpleNamespace
from unittest.mock import Mock, patch
from uuid import uuid4
from fastapi import HTTPException
from app.api import asignacion_catalogos as api
from app.api import asignaciones


class Consulta:
    """Registra filtros para verificar el alcance de cada consulta de lectura."""
    def __init__(self, rows):
        self.rows = rows
        self.calls = []

    def select(self, value):
        self.calls.append(("select", value))
        return self

    def eq(self, field, value):
        self.calls.append(("eq", field, value))
        return self

    def is_(self, field, value):
        self.calls.append(("is", field, value))
        return self

    def in_(self, field, value):
        self.calls.append(("in", field, value))
        return self

    def order(self, value):
        self.calls.append(("order", value))
        return self

    def execute(self):
        return SimpleNamespace(data=self.rows)


class BaseSimulada:
    def __init__(self, rows):
        self.rows = rows
        self.queries = {}

    def table(self, name):
        query = Consulta(self.rows.get(name, []))
        self.queries[name] = query
        return query


class CatalogosAsignacionTests(unittest.IsolatedAsyncioTestCase):
    async def test_ramo_transversal_conserva_id_y_habilita_varios_niveles(self):
        subject, first, second = [str(uuid4()) for _ in range(3)]
        db = BaseSimulada({"ramos": [{"id": subject, "nombre": "Asignatura", "nivel_curso_id": None,
                                      "ramo_nivel": [{"nivel_curso_id": first}, {"nivel_curso_id": second}]}]})
        with patch.object(api, "get_supabase_client", return_value=db):
            result = api.listar_opciones_creacion(SimpleNamespace(role_code="SUPERADMIN"))
        self.assertEqual(str(result.ramos[0].id), subject)
        self.assertEqual([str(level) for level in result.ramos[0].nivel_ids], [first, second])

    async def test_creacion_filtra_tipos_y_proyecta_usuarios(self):
        user_id = str(uuid4())
        school_id = str(uuid4())
        db = BaseSimulada({
            "tipos_actividad": [{"id": str(uuid4()), "nombre": "Reunión", "codigo": "REUNION"},
                                {"id": str(uuid4()), "nombre": "Capacitación", "codigo": "CAPACITACION"}],
            "usuarios": [{"id": user_id, "nombres": "Persona", "apellido_paterno": "Prueba",
                          "apellido_materno": None, "email": "persona@example.org", "roles": {"codigo": "MONITOR"}}],
        })
        def permiso(_db, *, role_code, tipo_codigo):
            if tipo_codigo == "CAPACITACION":
                raise HTTPException(403, "Sin permiso")
        with (
            patch.object(api, "get_supabase_client", return_value=db),
            patch.object(api, "_validar_permiso_tipo_actividad", side_effect=permiso),
            patch.object(api, "_scope_coordinador", return_value={school_id: {user_id}}),
        ):
            result = api.listar_opciones_creacion(SimpleNamespace(id=uuid4(), role_code="COORDINADOR"))
        self.assertEqual([item.codigo for item in result.tipos_actividad], ["REUNION"])
        self.assertEqual(str(result.participantes[0].id), user_id)
        self.assertEqual(result.participantes[0].email, "persona@example.org")
        self.assertIn(("in", "roles.codigo", ["DIRECTIVA", "COORDINADOR", "MONITOR"]), db.queries["usuarios"].calls)
        self.assertIn(("in", "id", [school_id]), db.queries["colegios"].calls)
        for table in ("usuarios", "colegios", "ramos"):
            self.assertIn(("eq", "activo", True), db.queries[table].calls)
            self.assertIn(("is", "deleted_at", "null"), db.queries[table].calls)

    async def test_recursos_se_restringen_al_colegio_activo(self):
        school = uuid4()
        db = BaseSimulada({})
        with (
            patch.object(api, "get_supabase_client", return_value=db),
            patch.object(api, "_obtener_colegio_activo") as validate,
        ):
            result = api.listar_recursos_colegio_asignacion(school, SimpleNamespace(role_code="DIRECTIVA"))
        validate.assert_called_once_with(db, colegio_id=school)
        self.assertEqual(result.contactos, [])
        for table in ("cursos_colegio", "contactos_colegio"):
            self.assertIn(("eq", "colegio_id", str(school)), db.queries[table].calls)
            self.assertIn(("eq", "activo", True), db.queries[table].calls)
            self.assertIn(("is", "deleted_at", "null"), db.queries[table].calls)

    async def test_espacios_pertenecen_al_ramo_validado(self):
        subject = uuid4()
        db = BaseSimulada({})
        with patch.object(api, "get_supabase_client", return_value=db), patch.object(api, "_validar_ramo_activo") as validate:
            api.listar_espacios_asignacion(subject, SimpleNamespace())
        validate.assert_called_once_with(db, ramo_id=subject)
        for table in ("espacios_reflexion", "espacios_encuentro"):
            self.assertIn(("eq", "ramo_id", str(subject)), db.queries[table].calls)
            self.assertIn(("is", "deleted_at", "null"), db.queries[table].calls)

    async def test_monitor_no_accede_a_catalogos_de_gestion(self):
        with self.assertRaises(HTTPException) as error:
            api.listar_catalogos_asignaciones(SimpleNamespace(role_code="MONITOR"))
        self.assertEqual(error.exception.status_code, 403)

    def test_permisos_no_dependen_del_cliente(self):
        for route in api.router.routes:
            dependency = route.dependant.dependencies[0].call
            if route.path.endswith("/estado-creacion"):
                self.assertIs(dependency, api.get_current_user)
                continue
            captured = dict(zip(dependency.__code__.co_freevars,
                                (cell.cell_contents for cell in dependency.__closure__)))
            expected = "VIEW_ASSIGNMENTS" if route.path == "/catalogos/asignaciones" else "REASSIGN_ASSIGNMENT" if any(path in route.path for path in ("/reasignacion", "/gestion-participantes")) else "UPDATE_ASSIGNMENT" if "/edicion" in route.path else "CREATE_ASSIGNMENT"
            self.assertEqual(captured["permission_code"], expected)

    def test_coordinador_sin_monitores_recibe_aviso_y_no_puede_abrir_creacion(self):
        school_id, coordinator_id = uuid4(), uuid4()
        db = BaseSimulada({
            "usuario_colegio": [{"colegio_id": school_id}],
            "colegios": [{"id": school_id}],
        })
        actor = SimpleNamespace(id=coordinator_id, role_code="COORDINADOR", effective_permissions={"CREATE_ASSIGNMENT"})
        with patch.object(api, "get_supabase_client", return_value=db):
            self.assertEqual(api.estado_creacion(actor), {
                "permitido": False,
                "aviso": api.AVISO_CREACION_COORDINADOR,
            })
            with self.assertRaises(HTTPException) as error:
                api.listar_opciones_creacion(actor)
        self.assertEqual(error.exception.status_code, 403)
        self.assertEqual(error.exception.detail, api.AVISO_CREACION_COORDINADOR)

    def test_agregar_ofrece_personas_activas_sin_exponer_correo(self):
        db = BaseSimulada({'usuarios': [{'id': str(uuid4()), 'nombres': 'Ana', 'email': 'private@example.org'}]})
        with patch.object(api, 'get_supabase_client', return_value=db):
            result = api.opciones_gestion_participantes(SimpleNamespace())
        self.assertNotIn('email', result['participantes'][0])
        self.assertIn(('eq', 'activo', True), db.queries['usuarios'].calls)
        self.assertIn(('is', 'deleted_at', 'null'), db.queries['usuarios'].calls)
        self.assertIn(('eq', 'activo', True), db.queries['tipos_participacion'].calls)

    def test_creacion_no_escolar_conserva_responsable_y_valida_monitores(self):
        actor = SimpleNamespace(id=uuid4(), role_code="COORDINADOR")
        monitor = uuid4()
        request = SimpleNamespace(state=SimpleNamespace(), client=None, headers={})
        participante = SimpleNamespace(usuario_id=monitor, tipo_participacion_id=uuid4())
        payload = asignaciones.AsignacionCreate(
            tipo_actividad_id=uuid4(),
            fecha=date(2030, 1, 2),
            hora_inicio=time(10),
            hora_fin=time(11),
            lugar="Casa Central",
            participantes=[vars(participante)],
        )
        db = Mock()
        db.rpc.return_value.execute.return_value.data = {"ok": True, "asignacion_id": str(uuid4())}
        with (
            patch.object(asignaciones, "get_supabase_client", return_value=db),
            patch.object(asignaciones, "_scope_coordinador", return_value={str(uuid4()): {str(monitor)}}),
            patch.object(asignaciones, "_obtener_tipo_actividad") as tipo,
            patch.object(asignaciones, "_validar_permiso_tipo_actividad"),
            patch.object(asignaciones, "_validar_participantes"),
            patch.object(asignaciones, "_validar_contactos"),
            patch.object(asignaciones, "_obtener_detalle_asignacion"),
        ):
            for codigo in ("CAPACITACION", "EVENTO_CASA_CENTRAL"):
                with self.subTest(codigo=codigo):
                    tipo.return_value = {"codigo": codigo}
                    asignaciones.crear_asignacion(request, payload, actor)
                    argumentos = db.rpc.call_args.args[1]
                    self.assertIsNone(argumentos["p_colegio_id"])
                    self.assertEqual(argumentos["p_coordinador_id"], str(actor.id))
                    self.assertEqual(argumentos["p_participantes"][0]["usuario_id"], str(monitor))

            db.rpc.reset_mock()
            payload.participantes[0].usuario_id = uuid4()
            with self.assertRaises(HTTPException) as error:
                asignaciones.crear_asignacion(request, payload, actor)
            self.assertEqual(error.exception.status_code, 403)
            db.rpc.assert_not_called()


if __name__ == "__main__":
    unittest.main()
