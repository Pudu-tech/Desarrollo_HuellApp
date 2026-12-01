-- Permite instancias sin colegio a coordinadores con monitores asignados.
BEGIN;

CREATE OR REPLACE FUNCTION public.validar_creacion_instancia_coordinador()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.usuarios u
        JOIN public.roles r ON r.id = u.rol_id
        WHERE u.id = NEW.created_by AND r.codigo = 'COORDINADOR'
    ) THEN
        PERFORM 1
        FROM public.usuario_colegio uc
        JOIN public.colegios c ON c.id = uc.colegio_id
        JOIN public.coordinador_monitor_colegio cmc
          ON cmc.colegio_id = uc.colegio_id AND cmc.coordinador_id = uc.usuario_id
        JOIN public.usuarios m ON m.id = cmc.monitor_id
        JOIN public.roles r ON r.id = m.rol_id
        WHERE uc.usuario_id = NEW.created_by
          AND (NEW.colegio_id IS NULL OR uc.colegio_id = NEW.colegio_id)
          AND uc.activo = true
          AND c.activo = true AND c.deleted_at IS NULL
          AND cmc.activo = true
          AND m.activo = true AND m.deleted_at IS NULL AND r.codigo = 'MONITOR'
        LIMIT 1
        FOR SHARE OF uc, c, cmc, m;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'COORDINATOR_CREATION_SCOPE_REQUIRED';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.crear_asignacion_atomica(
    p_tipo_actividad_id uuid,
    p_colegio_id uuid,
    p_coordinador_id uuid,
    p_curso_colegio_id uuid,
    p_sala_id uuid,
    p_ramo_id uuid,
    p_espacio_reflexion_id uuid,
    p_espacio_encuentro_id uuid,
    p_fecha date,
    p_hora_inicio time,
    p_hora_fin time,
    p_lugar text,
    p_observacion text,
    p_participantes jsonb,
    p_contactos jsonb,
    p_actor_user_id uuid,
    p_request_id uuid DEFAULT NULL,
    p_ip_address inet DEFAULT NULL,
    p_user_agent text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result jsonb;
    v_asignacion_id uuid;
    v_coordinador_id uuid := p_coordinador_id;
    v_actor_role text;
    v_actor_role_id uuid;
    v_count integer;
    v_old jsonb;
    v_new jsonb;
    v_monitor_id uuid;
BEGIN
    SELECT r.codigo, u.rol_id
    INTO v_actor_role, v_actor_role_id
    FROM public.usuarios u
    JOIN public.roles r ON r.id = u.rol_id
    WHERE u.id = p_actor_user_id
      AND u.activo = true
      AND u.deleted_at IS NULL;

    IF v_actor_role IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'ACTOR_NOT_FOUND');
    END IF;

    IF p_colegio_id IS NULL THEN
        v_coordinador_id := CASE WHEN v_actor_role = 'COORDINADOR' THEN p_actor_user_id END;
        IF v_coordinador_id IS NOT NULL AND jsonb_typeof(p_participantes) = 'array' THEN
            FOR v_monitor_id IN
                SELECT DISTINCT (item->>'usuario_id')::uuid
                FROM jsonb_array_elements(p_participantes) AS participantes(item)
                ORDER BY 1
            LOOP
                PERFORM 1
                FROM public.usuario_colegio uc
                JOIN public.colegios c ON c.id = uc.colegio_id
                JOIN public.coordinador_monitor_colegio cmc
                  ON cmc.colegio_id = uc.colegio_id AND cmc.coordinador_id = uc.usuario_id
                JOIN public.usuarios m ON m.id = cmc.monitor_id
                JOIN public.roles r ON r.id = m.rol_id
                WHERE uc.usuario_id = v_coordinador_id
                  AND cmc.monitor_id = v_monitor_id
                  AND uc.activo AND c.activo AND c.deleted_at IS NULL
                  AND cmc.activo AND m.activo AND m.deleted_at IS NULL AND r.codigo = 'MONITOR'
                ORDER BY uc.colegio_id
                LIMIT 1
                FOR SHARE OF uc, c, cmc, m;

                IF NOT FOUND THEN
                    RAISE EXCEPTION 'COORDINATOR_PARTICIPANT_SCOPE_REQUIRED';
                END IF;
            END LOOP;
        END IF;
    ELSE
        IF v_actor_role = 'COORDINADOR' THEN
            v_coordinador_id := p_actor_user_id;
        ELSIF v_coordinador_id IS NULL THEN
            SELECT count(*), (array_agg(uc.usuario_id ORDER BY uc.usuario_id))[1]
            INTO v_count, v_coordinador_id
            FROM public.usuario_colegio uc
            JOIN public.usuarios u ON u.id = uc.usuario_id
            JOIN public.roles r ON r.id = u.rol_id
            WHERE uc.colegio_id = p_colegio_id
              AND uc.activo = true
              AND u.activo = true
              AND u.deleted_at IS NULL
              AND r.codigo = 'COORDINADOR';

            IF v_count > 1 THEN
                RETURN jsonb_build_object('ok', false, 'error_code', 'COORDINATOR_REQUIRED');
            END IF;
        END IF;

        IF v_coordinador_id IS NOT NULL AND NOT EXISTS (
            SELECT 1
            FROM public.usuario_colegio uc
            JOIN public.usuarios u ON u.id = uc.usuario_id
            JOIN public.roles r ON r.id = u.rol_id
            WHERE uc.colegio_id = p_colegio_id
              AND uc.usuario_id = v_coordinador_id
              AND uc.activo = true
              AND u.activo = true
              AND u.deleted_at IS NULL
              AND r.codigo = 'COORDINADOR'
        ) THEN
            RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_COORDINATOR');
        END IF;

        IF v_actor_role = 'COORDINADOR' AND v_coordinador_id IS DISTINCT FROM p_actor_user_id THEN
            RETURN jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
        END IF;
    END IF;

    v_result := public.crear_asignacion_base_061(
        p_tipo_actividad_id,
        p_colegio_id,
        p_curso_colegio_id,
        p_sala_id,
        p_ramo_id,
        p_espacio_reflexion_id,
        p_espacio_encuentro_id,
        p_fecha,
        p_hora_inicio,
        p_hora_fin,
        p_lugar,
        p_observacion,
        p_participantes,
        p_contactos,
        p_actor_user_id,
        p_request_id,
        p_ip_address,
        p_user_agent
    );

    IF v_result->>'ok' <> 'true' THEN
        RETURN v_result;
    END IF;

    v_asignacion_id := (v_result->>'asignacion_id')::uuid;

    IF v_coordinador_id IS NOT NULL THEN
        SELECT to_jsonb(a) INTO v_old
        FROM public.asignaciones a
        WHERE a.id = v_asignacion_id;

        UPDATE public.asignaciones
        SET coordinador_id = v_coordinador_id,
            updated_at = CURRENT_TIMESTAMP,
            updated_by = p_actor_user_id
        WHERE id = v_asignacion_id
        RETURNING to_jsonb(asignaciones) INTO v_new;

        INSERT INTO public.audit_logs(
            actor_user_id, actor_role_id, action, entity_type, entity_id,
            old_values, new_values, description, request_id,
            ip_address, user_agent, source
        ) VALUES (
            p_actor_user_id, v_actor_role_id,
            'ASSIGN_ASSIGNMENT_COORDINATOR', 'ASSIGNMENT', v_asignacion_id,
            v_old, v_new,
            'Coordinador responsable asociado a la instancia.',
            p_request_id, p_ip_address, p_user_agent, 'WEB'
        );
    END IF;

    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.actualizar_asignacion_atomica(
    p_asignacion_id uuid,
    p_cambios jsonb,
    p_reemplazar_contactos boolean,
    p_contactos jsonb,
    p_expected_updated_at timestamptz,
    p_campos_modificados text[],
    p_actor_user_id uuid,
    p_request_id uuid DEFAULT NULL,
    p_ip_address inet DEFAULT NULL,
    p_user_agent text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actual public.asignaciones%ROWTYPE;
    v_target_colegio uuid;
    v_target_coordinador uuid;
    v_actor_role text;
    v_actor_role_id uuid;
    v_count integer;
    v_result jsonb;
    v_old jsonb;
    v_new jsonb;
BEGIN
    SELECT * INTO v_actual
    FROM public.asignaciones
    WHERE id = p_asignacion_id
      AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'NOT_FOUND');
    END IF;

    SELECT r.codigo, u.rol_id
    INTO v_actor_role, v_actor_role_id
    FROM public.usuarios u
    JOIN public.roles r ON r.id = u.rol_id
    WHERE u.id = p_actor_user_id
      AND u.activo = true
      AND u.deleted_at IS NULL;

    v_target_colegio := CASE
        WHEN p_cambios ? 'colegio_id' THEN nullif(p_cambios->>'colegio_id', '')::uuid
        ELSE v_actual.colegio_id
    END;

    v_target_coordinador := CASE
        WHEN p_cambios ? 'coordinador_id' THEN nullif(p_cambios->>'coordinador_id', '')::uuid
        WHEN v_target_colegio IS NOT DISTINCT FROM v_actual.colegio_id THEN v_actual.coordinador_id
        ELSE NULL
    END;

    IF v_target_colegio IS NULL THEN
        v_target_coordinador := v_actual.coordinador_id;
    ELSIF v_actor_role = 'COORDINADOR' THEN
        v_target_coordinador := p_actor_user_id;
    ELSIF v_target_coordinador IS NULL THEN
        SELECT count(*), (array_agg(uc.usuario_id ORDER BY uc.usuario_id))[1]
        INTO v_count, v_target_coordinador
        FROM public.usuario_colegio uc
        JOIN public.usuarios u ON u.id = uc.usuario_id
        JOIN public.roles r ON r.id = u.rol_id
        WHERE uc.colegio_id = v_target_colegio
          AND uc.activo = true
          AND u.activo = true
          AND u.deleted_at IS NULL
          AND r.codigo = 'COORDINADOR';

        IF v_count > 1 THEN
            RETURN jsonb_build_object('ok', false, 'error_code', 'COORDINATOR_REQUIRED');
        END IF;
    END IF;

    IF v_target_colegio IS NOT NULL AND v_target_coordinador IS NOT NULL AND NOT EXISTS (
        SELECT 1
        FROM public.usuario_colegio uc
        JOIN public.usuarios u ON u.id = uc.usuario_id
        JOIN public.roles r ON r.id = u.rol_id
        WHERE uc.colegio_id = v_target_colegio
          AND uc.usuario_id = v_target_coordinador
          AND uc.activo = true
          AND u.activo = true
          AND u.deleted_at IS NULL
          AND r.codigo = 'COORDINADOR'
    ) THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_COORDINATOR');
    END IF;

    IF v_actor_role = 'COORDINADOR' AND v_target_coordinador IS DISTINCT FROM p_actor_user_id THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
    END IF;

    v_result := public.actualizar_asignacion_base_061(
        p_asignacion_id,
        p_cambios - 'coordinador_id',
        p_reemplazar_contactos,
        p_contactos,
        p_expected_updated_at,
        array_remove(p_campos_modificados, 'coordinador_id'),
        p_actor_user_id,
        p_request_id,
        p_ip_address,
        p_user_agent
    );

    IF v_result->>'ok' <> 'true' THEN
        RETURN v_result;
    END IF;

    IF v_target_coordinador IS DISTINCT FROM v_actual.coordinador_id THEN
        SELECT to_jsonb(a) INTO v_old FROM public.asignaciones a WHERE a.id = p_asignacion_id;
        UPDATE public.asignaciones
        SET coordinador_id = v_target_coordinador,
            updated_at = CURRENT_TIMESTAMP,
            updated_by = p_actor_user_id
        WHERE id = p_asignacion_id
        RETURNING to_jsonb(asignaciones) INTO v_new;

        INSERT INTO public.audit_logs(
            actor_user_id, actor_role_id, action, entity_type, entity_id,
            old_values, new_values, description, request_id,
            ip_address, user_agent, source
        ) VALUES (
            p_actor_user_id, v_actor_role_id,
            'CHANGE_ASSIGNMENT_COORDINATOR', 'ASSIGNMENT', p_asignacion_id,
            v_old, v_new,
            'Coordinador responsable de la instancia actualizado.',
            p_request_id, p_ip_address, p_user_agent, 'WEB'
        );
    END IF;

    RETURN v_result;
END;
$$;

COMMIT;
