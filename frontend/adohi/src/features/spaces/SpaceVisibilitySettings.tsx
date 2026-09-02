"use client";

import { useEffect, useState } from "react";
import { PolicyNote } from "@/components/patterns";
import { Button, Select, TextArea } from "@/components/primitives";
import { useApp } from "@/context/AppProvider";
import { configurationRepository, spaceRepository } from "@/repositories/tools";

export function SpaceVisibilitySettings({
  onPublished,
}: {
  onPublished?: () => void;
}) {
  const app = useApp();
  const [visibility, setVisibility] = useState("private");
  const [joinPolicy, setJoinPolicy] = useState("invite_only");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const spaceId = app.activeSpace.id;
  const personal = app.activeSpace.type === "Personal";

  useEffect(() => {
    if (app.dataMode !== "live" || !app.can("configuration.manage") || personal) return;
    void configurationRepository.get("space.visibility", "SPACE", spaceId, spaceId)
      .then((row) => { if (typeof row.value === "string") setVisibility(row.value); })
      .catch(() => undefined);
    void configurationRepository.get("space.join_policy", "SPACE", spaceId, spaceId)
      .then((row) => { if (typeof row.value === "string") setJoinPolicy(row.value); })
      .catch(() => undefined);
    void configurationRepository.get("space.description", "SPACE", spaceId, spaceId)
      .then((row) => { if (typeof row.value === "string") setDescription(row.value); })
      .catch(() => undefined);
  }, [app.activeSpace.id, app.can, app.dataMode, personal, spaceId]);

  if (app.dataMode !== "live" || !app.can("configuration.manage")) return null;
  if (personal) {
    return (
      <PolicyNote>
        Personal Spaces stay private. Create a Creator, Group, or Business Space to appear in Discover.
      </PolicyNote>
    );
  }

  async function save(nextVisibility = visibility, nextJoin = joinPolicy, nextDescription = description) {
    setSaving(true);
    try {
      await configurationRepository.set({
        key: "space.visibility",
        value: nextVisibility,
        scopeType: "SPACE",
        scopeId: spaceId,
      }, spaceId);
      await configurationRepository.set({
        key: "space.join_policy",
        value: nextJoin,
        scopeType: "SPACE",
        scopeId: spaceId,
      }, spaceId);
      await configurationRepository.set({
        key: "space.description",
        value: nextDescription,
        scopeType: "SPACE",
        scopeId: spaceId,
      }, spaceId);
      if (nextVisibility === "public") {
        app.toast("This Space is public", "It now appears in Discover.");
      } else if (nextVisibility === "unlisted") {
        app.toast("Unlisted", "Reachable by URL, not listed in Discover.");
      } else {
        app.toast("This Space is private", "Only members can open it.");
      }
      onPublished?.();
    } catch (caught) {
      app.toast("Couldn't save", caught instanceof Error ? caught.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Discovery</h2>
      <p>Public Spaces appear in Discover. Unlisted is reachable by URL. Private stays member-only.</p>
      <div className="setting-row">
        <div>
          <strong>Visibility</strong>
          <p>People can find a public Space without joining it.</p>
        </div>
        <Select
          value={visibility}
          disabled={saving}
          onChange={(event) => {
            const value = event.target.value;
            setVisibility(value);
            void save(value, joinPolicy, description);
          }}
        >
          <option value="private">Private</option>
          <option value="unlisted">Unlisted</option>
          <option value="public">Public · Discoverable</option>
        </Select>
      </div>
      <div className="setting-row">
        <div>
          <strong>Join policy</strong>
          <p>Anyone can join creates membership immediately. Approval required creates a pending request. Invite only uses invitations.</p>
        </div>
        <Select
          value={joinPolicy}
          disabled={saving}
          onChange={(event) => {
            const value = event.target.value;
            setJoinPolicy(value);
            void save(visibility, value, description);
          }}
        >
          <option value="invite_only">Invite only</option>
          <option value="anyone">Anyone can join</option>
          <option value="approval_required">Approval required</option>
        </Select>
      </div>
      <label className="setting-row" htmlFor="space-description">
        <div>
          <strong>Public description</strong>
          <p>Shown on the public Space page. Leave blank to use the default copy.</p>
        </div>
      </label>
      <TextArea
        id="space-description"
        value={description}
        disabled={saving}
        rows={3}
        onChange={(event) => setDescription(event.target.value)}
        onBlur={() => void save(visibility, joinPolicy, description)}
      />
      {visibility === "private" ? (
        <div className="card-actions">
          <Button disabled={saving} onClick={() => { setVisibility("public"); void save("public", joinPolicy, description); }}>
            Make public and discoverable
          </Button>
        </div>
      ) : (
        <p>
          <LinkToPublic slugOrId={spaceId} />
        </p>
      )}
      {app.activeSpace.role === "Owner" ? (
        <div className="card-actions">
          <Button
            variant="secondary"
            disabled={saving}
            onClick={() => {
              void spaceRepository.update(spaceId, { status: "ARCHIVED" }, spaceId).then(() => {
                app.toast("Space archived", "Only an owner can archive a Space.");
                void app.refreshSpace();
              }).catch((caught) => app.toast("Couldn't archive", caught instanceof Error ? caught.message : undefined));
            }}
          >
            Archive this Space
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function LinkToPublic({ slugOrId }: { slugOrId: string }) {
  return <a href={`/space/${slugOrId}`}>View public page</a>;
}
