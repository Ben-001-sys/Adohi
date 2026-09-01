import { invalidState } from "../common/errors";
import type {
  AdohiContentDocument,
  AdohiContentMedia,
  AdohiContentVersion,
  ContentMediaUpload,
  ContentProvider,
  ContentReadOptions,
  ContentWriteInput,
  EnsureScopeInput,
} from "./content-provider";

export class UnconfiguredContentProvider implements ContentProvider {
  ensureScope(_input: EnsureScopeInput): Promise<{ externalId: string }> {
    throw invalidState("Payload content provider is not configured");
  }

  get(_id: string, _opts: ContentReadOptions): Promise<AdohiContentDocument> {
    throw invalidState("Payload content provider is not configured");
  }

  create(_input: ContentWriteInput): Promise<AdohiContentDocument> {
    throw invalidState("Payload content provider is not configured");
  }

  update(
    _id: string,
    _input: Partial<ContentWriteInput> & { scopeId: string },
  ): Promise<AdohiContentDocument> {
    throw invalidState("Payload content provider is not configured");
  }

  publish(_id: string, _opts: ContentReadOptions): Promise<AdohiContentDocument> {
    throw invalidState("Payload content provider is not configured");
  }

  unpublish(_id: string, _opts: ContentReadOptions): Promise<AdohiContentDocument> {
    throw invalidState("Payload content provider is not configured");
  }

  preview(_id: string, _opts: ContentReadOptions): Promise<AdohiContentDocument> {
    throw invalidState("Payload content provider is not configured");
  }

  listPublic(_scopeId: string): Promise<AdohiContentDocument[]> {
    throw invalidState("Payload content provider is not configured");
  }

  duplicate(_id: string, _opts: ContentReadOptions): Promise<AdohiContentDocument> {
    throw invalidState("Payload content provider is not configured");
  }

  versions(_id: string, _opts: ContentReadOptions): Promise<AdohiContentVersion[]> {
    throw invalidState("Payload content provider is not configured");
  }

  restore(_id: string, _versionId: string, _opts: ContentReadOptions): Promise<AdohiContentDocument> {
    throw invalidState("Payload content provider is not configured");
  }

  listMedia(_scopeId: string): Promise<AdohiContentMedia[]> {
    throw invalidState("Payload content provider is not configured");
  }

  uploadMedia(_input: ContentMediaUpload): Promise<AdohiContentMedia> {
    throw invalidState("Payload content provider is not configured");
  }

  getMediaFile(_id: string): Promise<{ body: Buffer; contentType: string; filename: string }> {
    throw invalidState("Payload content provider is not configured");
  }
}
