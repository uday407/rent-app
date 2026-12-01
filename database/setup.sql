-- ============================================================
-- RentApp Database Setup Script
-- Run this in PostgreSQL before starting the backend
-- ============================================================

-- Step 1: Create database (run as postgres superuser)
CREATE DATABASE rentapp_db;

-- Step 2: Connect to rentapp_db then run below

-- Create application user (optional, can use 'postgres' user)
-- CREATE USER rentapp_user WITH PASSWORD 'rentapp123';
-- GRANT ALL PRIVILEGES ON DATABASE rentapp_db TO rentapp_user;

-- Step 3: Tables are auto-created by Spring Boot (ddl-auto=update)
-- No manual table creation needed!

-- Step 4: (Optional) Insert first Admin user after app starts
-- Password below is BCrypt hash of 'admin123'
-- INSERT INTO users (email, password, full_name, phone, role, status, created_at, updated_at)
-- VALUES (
--   'admin@rentapp.com',
--   '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE36mggn.0dHewVde',
--   'Super Admin',
--   '9999999999',
--   'ADMIN',
--   'ACTIVE',
--   NOW(),
--   NOW()
-- );

-- You can also register via API:
-- POST http://localhost:8080/api/auth/register
-- { "fullName": "Admin", "email": "admin@rentapp.com", "password": "admin123", "role": "ADMIN" }
