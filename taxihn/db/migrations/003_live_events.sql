CREATE FUNCTION notify_trip_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 PERFORM pg_notify('taxihn_events',json_build_object('kind','trip','id',NEW.id)::text);
 RETURN NEW;
END $$;
CREATE TRIGGER trips_live AFTER INSERT OR UPDATE ON trips FOR EACH ROW EXECUTE FUNCTION notify_trip_change();
CREATE FUNCTION notify_location_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 PERFORM pg_notify('taxihn_events',json_build_object('kind','location','id',NEW.driver_id)::text);
 RETURN NEW;
END $$;
CREATE TRIGGER locations_live AFTER INSERT OR UPDATE ON driver_locations FOR EACH ROW EXECUTE FUNCTION notify_location_change();
