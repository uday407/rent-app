@REM ----------------------------------------------------------------------------
@REM Maven Wrapper startup batch script, version 3.2.0
@REM ----------------------------------------------------------------------------
@IF "%__MVNW_ARG0_NAME__%"=="" (SET "MVN_CMD=mvn") ELSE (SET "MVN_CMD=%__MVNW_ARG0_NAME__%")
@SET MAVEN_PROJECTBASEDIR=%~dp0
@SET MAVEN_WRAPPER_PROPERTIES_PATH=%MAVEN_PROJECTBASEDIR%.mvn\wrapper\maven-wrapper.properties
@IF NOT EXIST "%MAVEN_WRAPPER_PROPERTIES_PATH%" (
  @echo "No .mvn\wrapper\maven-wrapper.properties found"
  @exit /B 1
)
@FOR /F "usebackq tokens=1,2 delims==" %%a in ("%MAVEN_WRAPPER_PROPERTIES_PATH%") do (
  @IF "%%a"=="distributionUrl" SET DISTRIBUTION_URL=%%b
)
@SET JAVA_HOME_DETECTED=%JAVA_HOME%
@IF NOT "%JAVA_HOME%"=="" (
  @SET "MVN_JAVA=%JAVA_HOME%\bin\java.exe"
) ELSE (
  @SET "MVN_JAVA=java.exe"
)
@SET MAVEN_USER_HOME=%USERPROFILE%\.m2
@SET MAVEN_WRAPPER_JAR=%MAVEN_PROJECTBASEDIR%.mvn\wrapper\maven-wrapper.jar
@IF EXIST "%MAVEN_WRAPPER_JAR%" (
  @"%MVN_JAVA%" -jar "%MAVEN_WRAPPER_JAR%" %*
) ELSE (
  @echo Maven Wrapper JAR not found. Please download it.
  @exit /B 1
)
