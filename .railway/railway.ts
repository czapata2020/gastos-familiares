import { defineRailway, github, project, service, volume } from "railway/iac";
// Configuración de Railway como código (reemplaza a railway.json, que Railway deja de leer el 2027-01-01).
// Railway NO lee este archivo al desplegar: se aplica a mano con `railway config plan` y `railway config apply`.
// Las variables (claves) no viven aquí: se manejan solo en el panel de Railway.
export const partial = "gastos-familiares";
export default defineRailway(() => {
  // La base SQLite vive en este volumen. No cambiar el nombre ni quitarlo: Railway lo borraría.
  const datos = volume("gastos-familiares-volume", {
    region: "sfo",
    sizeMB: 5000,
    allowOnlineResize: true,
    alerts: { usage: { "80": {}, "95": {}, "100": {} } },
  });

  const gastosFamiliares = service("gastos-familiares", {
    source: github("czapata2020/gastos-familiares", { branch: "main", checkSuites: false }),
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    deploy: { restartPolicyType: "ON_FAILURE" },
    healthcheck: "/api/health",
    replicas: { sfo: 1 },
    domains: [{ domain: "app.cuentasclaras.stream", port: 8080 }],
    volumeMounts: { "/data": datos },
  });

  return project("precious-cat", {
    variables: { managed: false },
    resources: [datos, gastosFamiliares],
  });
});
