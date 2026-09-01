import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module";
import { configureHttpApp } from "./common/http-app";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureHttpApp(app);
  const port = Number(process.env.PORT ?? 3020);
  await app.listen(port, "0.0.0.0");
}

void bootstrap();
