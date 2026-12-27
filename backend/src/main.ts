import { createApplication } from './application.js';
import { ConfigurationError, readSettings } from './config/settings.js';

async function main() {
  const settings = readSettings(process.env);
  const app = await createApplication(settings);
  app.enableShutdownHooks();
  await app.listen(settings.port, settings.host);
  console.info('GradeFlow écoute sur le port ' + settings.port);
}

main().catch((error: unknown) => {
  const message = error instanceof ConfigurationError
    ? error.message
    : 'Initialisation impossible. Vérifiez notamment HOST et la disponibilité du port.';
  console.error('Échec du démarrage de GradeFlow. ' + message);
  process.exitCode = 1;
});
