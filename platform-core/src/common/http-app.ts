import { INestApplication, RequestMethod, ValidationPipe } from "@nestjs/common";

export const UNVERSIONED_PATHS = [
  { path: "health", method: RequestMethod.ALL },
  { path: "ready", method: RequestMethod.ALL },
  { path: "version", method: RequestMethod.ALL },
  { path: "auth/keycloak", method: RequestMethod.ALL },
  { path: "auth/keycloak/callback", method: RequestMethod.ALL },
  { path: "auth/session/handoff", method: RequestMethod.ALL },
  { path: "auth/dev/session", method: RequestMethod.ALL },
  { path: "auth/logout", method: RequestMethod.ALL },
  { path: "api/openapi.json", method: RequestMethod.GET },
];

export function configureHttpApp(app: INestApplication): INestApplication {
  const instance = app.getHttpAdapter().getInstance() as { set?: (key: string, value: unknown) => void };
  instance.set?.("trust proxy", 1);
  app.setGlobalPrefix("api/v1", { exclude: UNVERSIONED_PATHS });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  return app;
}
