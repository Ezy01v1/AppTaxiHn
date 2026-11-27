CREATE FUNCTION app_driver_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$ SELECT id FROM drivers WHERE profile_id=app_user() AND active $$;
DROP POLICY trips_access ON trips;
CREATE POLICY trips_access ON trips USING(customer_id=app_user() OR app_staff() OR driver_id=app_driver_id()) WITH CHECK(customer_id=app_user() OR app_staff() OR driver_id=app_driver_id());
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
CREATE POLICY drivers_read ON drivers FOR SELECT USING(app_staff() OR profile_id=app_user() OR id IN(SELECT driver_id FROM trips WHERE customer_id=app_user() AND status IN ('asignado','aceptado','en_camino','en_origen','en_curso','completado')));
CREATE POLICY drivers_write ON drivers FOR ALL USING(app_staff() OR profile_id=app_user()) WITH CHECK(app_staff() OR profile_id=app_user());
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
CREATE POLICY vehicles_read ON vehicles FOR SELECT USING(app_staff() OR id IN(SELECT vehicle_id FROM drivers));
CREATE POLICY vehicles_write ON vehicles FOR ALL USING(app_role()='administrador') WITH CHECK(app_role()='administrador');
ALTER TABLE pricing_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY pricing_read ON pricing_rules FOR SELECT USING(app_user() IS NOT NULL);
CREATE POLICY pricing_write ON pricing_rules FOR ALL USING(app_role()='administrador') WITH CHECK(app_role()='administrador');
ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY settings_read ON company_settings FOR SELECT USING(app_user() IS NOT NULL);
CREATE POLICY settings_write ON company_settings FOR ALL USING(app_role()='administrador') WITH CHECK(app_role()='administrador');
ALTER TABLE service_zones ENABLE ROW LEVEL SECURITY;
CREATE POLICY zones_read ON service_zones FOR SELECT USING(app_user() IS NOT NULL);
CREATE POLICY zones_write ON service_zones FOR ALL USING(app_role()='administrador') WITH CHECK(app_role()='administrador');
ALTER TABLE trip_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY assignments_read ON trip_assignments FOR SELECT USING(trip_id IN(SELECT id FROM trips));
CREATE POLICY assignments_write ON trip_assignments FOR INSERT WITH CHECK(app_staff());
ALTER TABLE daily_closings ENABLE ROW LEVEL SECURITY;
CREATE POLICY closings_access ON daily_closings USING(app_role()='administrador') WITH CHECK(app_role()='administrador');
-- Prevent unprivileged direct SQL modification of a role through the self-profile policy.
REVOKE UPDATE ON profiles FROM taxihn_app;
GRANT UPDATE(name,phone) ON profiles TO taxihn_app;
-- Account administration is routed through a tightly scoped security-definer function.
CREATE FUNCTION manage_account(target text,enabled boolean,new_role text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN
 IF app_role()<>'administrador' OR target=app_user() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF new_role NOT IN ('cliente','conductor','operador','administrador') THEN RAISE EXCEPTION 'Invalid role'; END IF;
 UPDATE profiles SET active=enabled,role=new_role WHERE id=target;
END $$;
REVOKE ALL ON FUNCTION manage_account(text,boolean,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION manage_account(text,boolean,text) TO taxihn_app;
