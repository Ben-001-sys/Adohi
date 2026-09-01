import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { createHash } from "node:crypto";
import { Repository } from "typeorm";
import { generateId } from "../common/ids";
import { OutboxEventEntity } from "./persistence/outbox-event.entity";

@Injectable()
export class OutboxService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxService.name);
  private timer?: NodeJS.Timeout;
  private nats: { publish: (subject: string, data: Uint8Array) => Promise<unknown>; close: () => Promise<void> } | null = null;

  constructor(
    @InjectRepository(OutboxEventEntity) private readonly events: Repository<OutboxEventEntity>,
  ) {}

  async enqueue(type: string, payload: Record<string, unknown>): Promise<OutboxEventEntity> {
    return this.events.save(
      this.events.create({
        id: generateId(),
        type,
        payload,
        status: "pending",
        attempts: 0,
        publishedAt: null,
      }),
    );
  }

  async onModuleInit(): Promise<void> {
    const url = process.env.NATS_URL;
    if (url) {
      try {
        const nats = await import("nats");
        const connection = await nats.connect({ servers: url });
        this.nats = {
          publish: async (subject, data) => connection.publish(subject, data),
          close: () => connection.close(),
        };
        this.logger.log("NATS outbox publisher connected");
      } catch (error) {
        this.logger.warn("NATS is configured but unavailable; outbox will retry");
      }
    }
    this.timer = setInterval(() => {
      void this.flush();
    }, 5000);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
    }
    await this.nats?.close();
  }

  async flush(): Promise<void> {
    const pending = await this.events.find({ where: { status: "pending" }, take: 50, order: { createdAt: "ASC" } });
    for (const event of pending) {
      try {
        if (this.nats) {
          const body = new TextEncoder().encode(JSON.stringify({ type: event.type, payload: event.payload, id: event.id }));
          await this.nats.publish(`adohi.commerce.${event.type}`, body);
          event.status = "published";
          event.publishedAt = new Date();
        } else if (!process.env.NATS_URL) {
          event.status = "published";
          event.publishedAt = new Date();
        } else {
          event.attempts += 1;
          if (event.attempts >= 20) {
            event.status = "failed";
          }
        }
        await this.events.save(event);
      } catch (error) {
        event.attempts += 1;
        if (event.attempts >= 20) {
          event.status = "failed";
        }
        await this.events.save(event);
      }
    }
  }
}

export function hashPayload(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);
}
