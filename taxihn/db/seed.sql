INSERT INTO vehicles(unit,plate,brand,model,year,color) VALUES
('HN-001','TAA-1001','Toyota','Corolla',2022,'Blanco'),('HN-002','TAA-1002','Hyundai','Accent',2021,'Amarillo'),('HN-003','TAA-1003','Kia','Rio',2023,'Blanco') ON CONFLICT DO NOTHING;
INSERT INTO drivers(name,phone,license,license_expire,vehicle_id,availability)
SELECT d.name,d.phone,d.license,'2028-12-31',v.id,'conectado' FROM (VALUES ('Carlos Mejía','+50499990001','DEMO-001','HN-001'),('María López','+50499990002','DEMO-002','HN-002'),('José Rivera','+50499990003','DEMO-003','HN-003')) AS d(name,phone,license,unit) JOIN vehicles v ON v.unit=d.unit ON CONFLICT DO NOTHING;
