import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { RequireCapability } from "../authorization/require-capability.decorator";
import { CapabilityKey } from "../common/enums";
import { Public } from "../identity/public.decorator";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import {
  CandidateDto,
  CaptureDto,
  CreateDecisionDto,
  CreateNoteDto,
  CreateOwnedItemDto,
  CreatePlanDto,
  CreateReminderDto,
  CreateShareDto,
  CreateTaskDto,
  CriterionDto,
  LibraryAttachDto,
  ListItemDto,
  MemberDto,
  NamedDto,
  UpdateCollectionDto,
  UpdateListItemDto,
  UpdateSavedDto,
  UpdateTaskDto,
} from "./tools.dto";
import { ToolsService } from "./tools.service";

@Controller()
export class ToolsController {
  constructor(private readonly tools: ToolsService) {}

  @Get("library")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  library(@Req() req: AuthedRequest, @Query("q") q?: string) {
    return this.tools.library(req.authz!, q);
  }

  @Post("library/attach")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  attach(@Req() req: AuthedRequest, @Body() body: LibraryAttachDto) {
    return this.tools.attachLibraryItems(req.authz!, body, correlationIdOf(req));
  }

  @Post("capture")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  capture(@Req() req: AuthedRequest, @Body() body: CaptureDto) {
    return this.tools.capture(req.authz!, body, correlationIdOf(req));
  }

  @Get("capture")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listCapture(@Req() req: AuthedRequest) {
    return this.tools.listSaved(req.authz!).then((items) => ({ items }));
  }

  @Get("saved/:id")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  getSaved(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.tools.getSaved(req.authz!, id);
  }

  @Patch("saved/:id")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  updateSaved(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: UpdateSavedDto) {
    return this.tools.updateSaved(req.authz!, id, body);
  }

  @Post("collections")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  createCollection(@Req() req: AuthedRequest, @Body() body: NamedDto) {
    return this.tools.createCollection(req.authz!, body.name, correlationIdOf(req));
  }

  @Get("collections")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listCollections(@Req() req: AuthedRequest) {
    return this.tools.listCollections(req.authz!).then((collections) => ({ collections }));
  }

  @Get("collections/:id")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  getCollection(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.tools.getCollection(req.authz!, id);
  }

  @Patch("collections/:id")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  updateCollection(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: UpdateCollectionDto) {
    return this.tools.updateCollection(req.authz!, id, body, correlationIdOf(req));
  }

  @Post("collections/:id/members")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  addMember(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: MemberDto) {
    return this.tools.addCollectionMember(req.authz!, id, body);
  }

  @Delete("collections/:id/members/:memberId")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  removeMember(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Param("memberId") memberId: string,
  ) {
    return this.tools.removeCollectionMember(req.authz!, id, memberId);
  }

  @Post("lists")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  createList(@Req() req: AuthedRequest, @Body() body: NamedDto) {
    return this.tools.createList(req.authz!, body.name);
  }

  @Get("lists")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listLists(@Req() req: AuthedRequest) {
    return this.tools.listLists(req.authz!).then((lists) => ({ lists }));
  }

  @Get("lists/:id")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  getList(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.tools.getList(req.authz!, id);
  }

  @Post("lists/:id/items")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  addListItem(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: ListItemDto) {
    return this.tools.addListItem(req.authz!, id, body);
  }

  @Patch("lists/:id/items/:itemId")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  updateListItem(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Param("itemId") itemId: string,
    @Body() body: UpdateListItemDto,
  ) {
    return this.tools.updateListItem(req.authz!, id, itemId, body);
  }

  @Post("plans")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  createPlan(@Req() req: AuthedRequest, @Body() body: CreatePlanDto) {
    return this.tools.createPlan(req.authz!, body, correlationIdOf(req));
  }

  @Get("plans")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listPlans(@Req() req: AuthedRequest) {
    return this.tools.listPlans(req.authz!).then((plans) => ({ plans }));
  }

  @Get("plans/:id")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  getPlan(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.tools.getPlan(req.authz!, id);
  }

  @Post("tasks")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  createTask(@Req() req: AuthedRequest, @Body() body: CreateTaskDto) {
    return this.tools.createTask(req.authz!, body);
  }

  @Get("tasks")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listTasks(@Req() req: AuthedRequest) {
    return this.tools.listTasks(req.authz!).then((tasks) => ({ tasks }));
  }

  @Patch("tasks/:id")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  updateTask(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: UpdateTaskDto) {
    return this.tools.updateTask(req.authz!, id, body);
  }

  @Post("reminders")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  createReminder(@Req() req: AuthedRequest, @Body() body: CreateReminderDto) {
    return this.tools.createReminder(req.authz!, body);
  }

  @Get("reminders")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listReminders(@Req() req: AuthedRequest) {
    return this.tools.listReminders(req.authz!).then((reminders) => ({ reminders }));
  }

  @Get("today")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  today(@Req() req: AuthedRequest) {
    return this.tools.today(req.authz!);
  }

  @Post("decisions")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  createDecision(@Req() req: AuthedRequest, @Body() body: CreateDecisionDto) {
    return this.tools.createDecision(req.authz!, body.title, correlationIdOf(req));
  }

  @Get("decisions")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listDecisions(@Req() req: AuthedRequest) {
    return this.tools.listDecisions(req.authz!).then((decisions) => ({ decisions }));
  }

  @Get("decisions/:id")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  getDecision(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.tools.getDecision(req.authz!, id);
  }

  @Post("decisions/:id/candidates")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  addCandidate(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: CandidateDto) {
    return this.tools.addCandidate(req.authz!, id, body);
  }

  @Post("decisions/:id/criteria")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  addCriterion(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: CriterionDto) {
    return this.tools.addCriterion(req.authz!, id, body);
  }

  @Post("notes")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  createNote(@Req() req: AuthedRequest, @Body() body: CreateNoteDto) {
    return this.tools.createNote(req.authz!, body);
  }

  @Get("notes")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listNotes(@Req() req: AuthedRequest) {
    return this.tools.listNotes(req.authz!).then((notes) => ({ notes }));
  }

  @Post("owned-items")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  createOwned(@Req() req: AuthedRequest, @Body() body: CreateOwnedItemDto) {
    return this.tools.createOwnedItem(req.authz!, body);
  }

  @Get("owned-items")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  listOwned(@Req() req: AuthedRequest) {
    return this.tools.listOwnedItems(req.authz!).then((items) => ({ items }));
  }

  @Post("shares")
  @RequireCapability(CapabilityKey.SHARE_CREATE)
  createShare(@Req() req: AuthedRequest, @Body() body: CreateShareDto) {
    return this.tools.createShare(req.authz!, body, correlationIdOf(req));
  }

  @Get("shares")
  @RequireCapability(CapabilityKey.SHARE_CREATE)
  listShares(@Req() req: AuthedRequest) {
    return this.tools.listShares(req.authz!).then((shares) => ({ shares }));
  }

  @Public()
  @Get("shares/:token")
  publicShare(@Param("token") token: string) {
    return this.tools.getPublicShare(token);
  }
}
