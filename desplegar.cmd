@echo off
rem Despliegue reproducible: compila Angular, lo empaqueta dentro del WAR de Spring Boot
rem y levanta todo (API + JSP + Angular) en http://localhost:8080
setlocal
cd /d "%~dp0"

echo.
echo [1/3] Compilando el frontend Angular...
pushd frontend
call npm ci --no-audit --no-fund || goto :error
call npm run build:app || goto :error
popd

echo.
echo [2/3] Empaquetando Spring Boot con Angular incluido...
call mvnw.cmd -q clean package -DskipTests || goto :error

echo.
echo [3/3] Iniciando la aplicacion...
echo     Angular:  http://localhost:8080/app/
echo     JSP/JSF:  http://localhost:8080/
echo     API REST: http://localhost:8080/api
echo     (Ctrl+C para detener)
echo.
java -jar target\sistema-gestion-pedidos.war
goto :eof

:error
echo.
echo El despliegue fallo. Revise los mensajes anteriores.
pause
exit /b 1
