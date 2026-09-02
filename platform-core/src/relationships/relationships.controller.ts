import { Body, Controller, Delete, Get, Param, Post, Req } from "@nestjs/common";
import { GrantCollaboratorDto } from "../common/dto/request.dto";
import { mapRelationship, mapRelationshipCollection } from "../common/dto/mappers";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { RelationshipsService } from "./relationships.service";

@Controller()
export class RelationshipsController {
  constructor(private readonly relationships: RelationshipsService) {}

  @Get("me/relationships")
  async mine(@Req() req: AuthedRequest) {
    const relationships = await this.relationships.listForActor(req.principal!.id);
    return { relationships: relationships.map(mapRelationship) };
  }

  @Get("spaces/:id/relationship")
  async forSpace(@Req() req: AuthedRequest, @Param("id") id: string) {
    const relationships = await this.relationships.resolveForSpace(req.principal!.id, id);
    return {
      targetId: id,
      targetType: "SPACE",
      relationship: this.relationships.accessLabel(relationships, true),
      relationships: relationships.map(mapRelationship),
    };
  }

  @Post("spaces/:id/subscribe")
  async subscribe(@Req() req: AuthedRequest, @Param("id") id: string) {
    const row = await this.relationships.subscribe(req.principal!, id, correlationIdOf(req));
    return mapRelationship({
      type: "SUBSCRIBER",
      state: row.state,
      targetType: "SPACE",
      targetId: row.targetId,
      source: row.source,
    });
  }

  @Post("spaces/:id/unsubscribe")
  async unsubscribe(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.relationships.unsubscribe(req.principal!, id, correlationIdOf(req));
  }

  @Get("me/collaborations")
  async collaborations(@Req() req: AuthedRequest) {
    const rows = await this.relationships.listMyCollaborations(req.principal!.id);
    return { collaborations: rows.map(mapRelationshipCollection) };
  }

  @Get("me/collaborations/:collectionId")
  async collaboration(@Req() req: AuthedRequest, @Param("collectionId") collectionId: string) {
    return this.relationships.getCollaborationCollection(req.principal!.id, collectionId);
  }

  @Get("collections/:id/collaborators")
  async listCollaborators(@Req() req: AuthedRequest, @Param("id") id: string) {
    const collaborators = await this.relationships.listCollaborators(req.authz!, id);
    return { collaborators: collaborators.map(mapRelationship) };
  }

  @Post("collections/:id/collaborators")
  async grant(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: GrantCollaboratorDto) {
    const row = await this.relationships.grantCollaborator(
      req.principal!,
      req.authz!,
      id,
      body.principalId,
      correlationIdOf(req),
    );
    return mapRelationship({
      type: "COLLABORATOR",
      state: row.state,
      targetType: "OBJECT",
      targetId: row.targetId,
      targetKind: row.targetKind,
      source: row.source,
    });
  }

  @Delete("collections/:id/collaborators/:principalId")
  async revoke(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Param("principalId") principalId: string,
  ) {
    return this.relationships.revokeCollaborator(req.authz!, id, principalId, correlationIdOf(req));
  }
}
