"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Field, Progress, Select, TextArea, TextInput } from "@/components/primitives";
import { PolicyNote } from "@/components/patterns";
import { SPACE_INTENTS, useApp } from "@/context/AppProvider";
import { CaptureForm } from "@/features/tools/ToolPages";
import { NavIcon } from "@/components/primitives/NavIcon";
import { PRODUCTS } from "@/fixtures/ama";

function GlyphMark({ name }: { name: string }) {
  return (
    <span className="glyph">
      <NavIcon glyph={name} size={20} className="i8-icon" />
    </span>
  );
}

function ModalFrame({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const ignoreBackdrop = useRef(true);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    ignoreBackdrop.current = true;
    if (!dialog.open) {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute("open", "open");
      }
      window.dispatchEvent(new Event("adohi:overlay-open"));
    }
    const allowBackdrop = window.setTimeout(() => {
      ignoreBackdrop.current = false;
    }, 250);
    const onCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => {
      window.clearTimeout(allowBackdrop);
      dialog.removeEventListener("cancel", onCancel);
      if (dialog.open) {
        try {
          dialog.close();
        } catch {
          dialog.removeAttribute("open");
        }
      }
    };
  }, [onClose]);

  return (
    <dialog ref={dialogRef} className="modal" onClick={(event) => {
      if (ignoreBackdrop.current) return;
      if (event.target === dialogRef.current) onClose();
    }}>
      <div>
        <div className="modal-head">
          <div><h2>{title}</h2></div>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  );
}

export function Overlays() {
  const app = useApp();
  const [spaceName, setSpaceName] = useState("");
  const [spaceIntent, setSpaceIntent] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState("Item not as described");
  const [returnDetail, setReturnDetail] = useState("");
  const [affiliateDestination, setAffiliateDestination] = useState(PRODUCTS[0].title);
  const [affiliateLabel, setAffiliateLabel] = useState("WhatsApp status");
  const [command, setCommand] = useState("");

  const search = app.search;
  const openModal = app.openModal;
  const closeModal = app.closeModal;
  useEffect(() => {
    if (app.modal === "search") {
      void search("");
    }
  }, [app.modal, search]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openModal("search");
      }
      if (event.key === "Escape") closeModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeModal, openModal]);

  if (!app.modal) return null;

  if (app.modal === "spaces") {
    return (
      <ModalFrame title="Switch Space" onClose={app.closeModal}>
        <p style={{ color: "var(--text-secondary)", marginTop: 0 }}>Space changes operating context. It does not sign you into a different human account.</p>
        <div className="modal-list">
          {app.spaces.map((space) => (
            <button key={space.id} type="button" onClick={() => app.switchSpace(space.id)}>
              <GlyphMark name={space.id === app.activeSpace.id ? "check" : "people"} />
              <span><strong>{space.name}</strong><small>{space.type} · {space.role}</small></span>
              <span>›</span>
            </button>
          ))}
        </div>
        <p className="modal-section-title">Space actions</p>
        <div className="modal-list">
          <button type="button" onClick={() => app.openModal("create-space")}>
            <GlyphMark name="plus" />
            <span><strong>Create a Space</strong><small>Start with understandable intent</small></span>
            <span>›</span>
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "account") {
    return (
      <ModalFrame title="Accounts" onClose={app.closeModal}>
        <p style={{ color: "var(--text-secondary)", marginTop: 0 }}>Account switching and Space switching are intentionally separate.</p>
        {app.dataMode === "live" ? (
          <div className="modal-list">
            <button type="button">
              <span className="glyph">{app.account.initials}</span>
              <span><strong>{app.account.name}</strong><small>{app.authenticated ? app.account.spacesLabel : "Sign in to see your Spaces"}</small></span>
              <span>✓</span>
            </button>
          </div>
        ) : (
        <div className="modal-list">
          <button type="button" onClick={() => app.switchAccount("ama")}>
            <span className="glyph">AM</span>
            <span><strong>Ama Mensah</strong><small>Active account · 4 Spaces</small></span>
            <span>{app.account.id === "ama" ? "✓" : "›"}</span>
          </button>
          <button type="button" onClick={() => app.switchAccount("amak")}>
            <span className="glyph">AK</span>
            <span><strong>Ama K.</strong><small>Demo second account</small></span>
            <span>{app.account.id === "amak" ? "✓" : "›"}</span>
          </button>
        </div>
        )}
        <p className="modal-section-title">Account</p>
        <div className="modal-list">
          <Link href="/settings" className="button ghost" style={{ display: "grid", gridTemplateColumns: "42px 1fr auto", width: "100%", textAlign: "left" }} onClick={app.closeModal}>
            <GlyphMark name="settings" />
            <span><strong>Account settings</strong><small>Privacy, security, appearance and data</small></span>
            <span>›</span>
          </Link>
          {app.dataMode === "live" ? (
            app.authenticated ? (
              <button type="button" onClick={() => { app.closeModal(); app.signOut(); }}>
                <GlyphMark name="logout" />
                <span><strong>Sign out</strong><small>End this session</small></span>
                <span>›</span>
              </button>
            ) : (
              <button type="button" onClick={() => { app.closeModal(); app.signIn("/"); }}>
                <GlyphMark name="login" />
                <span><strong>Sign in</strong><small>Continue with your account</small></span>
                <span>›</span>
              </button>
            )
          ) : (
          <Link href="/welcome" className="button ghost" style={{ display: "grid", gridTemplateColumns: "42px 1fr auto", width: "100%", textAlign: "left" }} onClick={app.closeModal}>
            <GlyphMark name="info" />
            <span><strong>About this prototype</strong><small>Frontend foundation and simulated adapters</small></span>
            <span>›</span>
          </Link>
          )}
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "capture") {
    return (
      <ModalFrame title="Save something" onClose={app.closeModal}>
        <p style={{ color: "var(--text-secondary)", marginTop: 0 }}>Capture first. You can organize it later.</p>
        <CaptureForm />
      </ModalFrame>
    );
  }

  if (app.modal === "create") {
    return (
      <ModalFrame title={`Create in ${app.activeSpace.name}`} onClose={app.closeModal}>
        <p style={{ color: "var(--text-secondary)", marginTop: 0 }}>Only likely actions for this context are shown.</p>
        <div className="modal-list">
          {app.activeSpace.create.map((choice) => (
            <Link
              key={choice.slug}
              href={`/create/${choice.slug}`}
              onClick={app.closeModal}
              style={{ display: "grid", gridTemplateColumns: "42px minmax(0,1fr) auto", alignItems: "center", gap: 11, padding: 10, borderRadius: 11, textDecoration: "none" }}
            >
              <GlyphMark name={choice.icon} />
              <span><strong>{choice.kind}</strong><small>{choice.description}</small></span>
              <span>›</span>
            </Link>
          ))}
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "search") {
    return (
      <ModalFrame title="Search Adohi or run an action" onClose={app.closeModal}>
        <div className="search-hero">
          <input
            autoFocus
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void app.search(command);
            }}
            placeholder="Search objects or actions…"
            aria-label="Search objects or actions"
          />
          <Button onClick={() => void app.search(command)}>Search</Button>
        </div>
        <div style={{ marginTop: 14 }}>
          {app.searchLoading ? <div className="card"><p>Searching…</p></div> : null}
          {!app.searchLoading && app.searchResults.length === 0 ? (
            <p style={{ color: "var(--text-secondary)" }}>Try “laptop”, “create event”, “Acme”, or “sync”.</p>
          ) : null}
          {!app.searchLoading && app.searchResults.length > 0 ? (
            <div className="modal-list">
              {app.searchResults.map((result) => (
                result.href ? (
                  <Link key={`${result.type}-${result.title}`} href={result.href} onClick={app.closeModal} style={{ display: "grid", gridTemplateColumns: "42px minmax(0,1fr) auto", alignItems: "center", gap: 11, padding: 10, borderRadius: 11, textDecoration: "none" }}>
                    <GlyphMark name={result.icon} />
                    <span><strong>{result.title}</strong><small>{result.type} · {result.subtitle}</small></span>
                    <span>›</span>
                  </Link>
                ) : (
                  <button key={`${result.type}-${result.title}`} type="button" onClick={() => result.action && app.runSearchAction(result.action)}>
                    <GlyphMark name={result.icon} />
                    <span><strong>{result.title}</strong><small>{result.type} · {result.subtitle}</small></span>
                    <span>›</span>
                  </button>
                )
              ))}
            </div>
          ) : null}
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "share") {
    return (
      <ModalFrame title="Share collection" onClose={app.closeModal}>
        <p>Anyone with this secure link can view this collection. It is not listed in public discovery while unlisted.</p>
        <Field label="Opaque share link">
          <TextInput readOnly value={app.shareLink.url} />
        </Field>
        <div className="card-actions">
          <Button onClick={app.copyShareLink}>Copy link</Button>
          <Button variant="secondary" onClick={() => app.demoAction("Invite sent")}>Invite people</Button>
          <Button variant="ghost" onClick={() => app.demoAction("QR ready")}>QR</Button>
        </div>
        <hr style={{ border: 0, borderTop: "1px solid var(--border)", margin: "20px 0" }} />
        <h3>Earned Discovery</h3>
        <Progress value={(app.qualifiedViews / app.threshold) * 100} />
        <p>
          <strong>{app.qualifiedViews} / {app.threshold}</strong> qualified viewers.{" "}
          {app.qualifiedViews >= app.threshold
            ? "Publishing is now available, but remains your choice."
            : `${app.threshold - app.qualifiedViews} more genuine viewers until public discovery becomes available.`}
        </p>
        <PolicyNote>Paid promotion cannot bypass privacy or public-eligibility policy.</PolicyNote>
        <p className="modal-section-title">Link settings</p>
        <div className="modal-list">
          <button type="button" onClick={app.pauseShareLink}>
            <GlyphMark name="pause" />
            <span><strong>{app.shareLink.paused ? "Resume link" : "Pause link"}</strong><small>Temporarily stop new access</small></span>
            <span>›</span>
          </button>
          <button type="button" onClick={app.revokeShareLink}>
            <GlyphMark name="close" />
            <span><strong>Revoke link</strong><small>Create a new link later if needed</small></span>
            <span>›</span>
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "return") {
    return (
      <ModalFrame title="Request return or refund" onClose={app.closeModal}>
        <PolicyNote>
          <strong>Eligible according to your purchase-specific terms.</strong><br />
          The seller&apos;s future policy changes do not alter this order&apos;s captured terms.
        </PolicyNote>
        <Field label="What happened?">
          <Select value={returnReason} onChange={(event) => setReturnReason(event.target.value)}>
            <option>Item not as described</option>
            <option>Damaged item</option>
            <option>Wrong item</option>
            <option>Changed my mind</option>
          </Select>
        </Field>
        <Field label="Details">
          <TextArea value={returnDetail} onChange={(event) => setReturnDetail(event.target.value)} placeholder="Add useful details…" />
        </Field>
        <Field label="Evidence" hint="This prototype does not upload real files.">
          <Button variant="secondary" onClick={() => app.demoAction("Evidence attached")}>＋ Add photo or file</Button>
        </Field>
        <div className="card-actions">
          <Button onClick={() => app.submitReturn(returnReason, returnDetail)}>Submit request</Button>
          <Button variant="secondary" onClick={app.closeModal}>Cancel</Button>
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "bulk") {
    return (
      <ModalFrame title="Preview bulk action" onClose={app.closeModal}>
        <p><strong>{app.selectedCatalog.length} products</strong> selected.</p>
        <Field label="Action">
          <Select defaultValue="Archive selected">
            <option>Archive selected</option>
            <option>Add category</option>
            <option>Update metadata</option>
          </Select>
        </Field>
        <PolicyNote tone="warning">
          <strong>Preview only.</strong><br />
          Permissions will be validated again before the job runs. This demo intentionally returns one partial failure.
        </PolicyNote>
        <div className="card-actions">
          <Button onClick={() => void app.runBulk()}>Confirm and run simulated job</Button>
          <Button variant="secondary" onClick={app.closeModal}>Cancel</Button>
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "bulk-running") {
    return (
      <ModalFrame title="Bulk job running" onClose={app.closeModal}>
        <p>Processing {app.selectedCatalog.length} selected products…</p>
        <Progress value={app.bulkProgress} />
        <p>{app.bulkProgress < 50 ? "Permission checks complete." : app.bulkProgress < 100 ? "Applying changes…" : "Finished with a partial failure."}</p>
      </ModalFrame>
    );
  }

  if (app.modal === "bulk-result" && app.bulkResult) {
    return (
      <ModalFrame title="Bulk job complete" onClose={app.closeModal}>
        <div className="metric-strip">
          <div className="metric"><b>{app.bulkResult.success}</b><span>Success</span></div>
          <div className="metric"><b>{app.bulkResult.failed}</b><span>Failed</span></div>
          <div className="metric"><b>0</b><span>Skipped</span></div>
          <div className="metric"><b>{app.bulkResult.total}</b><span>Total</span></div>
        </div>
        <PolicyNote tone="warning" >
          One item failed because its state changed while the job was running. You can retry only the failed item.
        </PolicyNote>
        <div className="card-actions" style={{ marginTop: 16 }}>
          <Button onClick={app.retryFailedBulk}>Retry failed</Button>
          <Button variant="secondary" onClick={app.closeModal}>Done</Button>
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "delivery-problem" || app.modal === "dispute") {
    return (
      <ModalFrame title="Delivery problem" onClose={app.closeModal}>
        <PolicyNote tone="warning">Do not share the confirmation code if you have not received and inspected the order.</PolicyNote>
        <Field label="What happened?">
          <TextArea placeholder="Describe the delivery issue…" />
        </Field>
        <div className="card-actions">
          <Button onClick={app.submitDispute}>Open simulated dispute</Button>
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "policy") {
    return (
      <ModalFrame title="Purchase-specific return terms" onClose={app.closeModal}>
        <p>Eligible return requests may be submitted within the period captured on this order. The exact terms shown here are a snapshot for this purchase.</p>
        <PolicyNote>Platform safeguards and applicable legal requirements remain higher-level constraints.</PolicyNote>
      </ModalFrame>
    );
  }

  if (app.modal === "affiliate-link") {
    return (
      <ModalFrame title="Create affiliate link" onClose={app.closeModal}>
        <Field label="Destination">
          <Select value={affiliateDestination} onChange={(event) => setAffiliateDestination(event.target.value)}>
            <option>Everyday Canvas Backpack</option>
            <option>My everyday work setup</option>
          </Select>
        </Field>
        <Field label="Private source label">
          <TextInput value={affiliateLabel} onChange={(event) => setAffiliateLabel(event.target.value)} />
        </Field>
        <PolicyNote>The public URL will be opaque. Affiliate identity and campaign metadata stay behind the resolver.</PolicyNote>
        <div className="card-actions">
          <Button onClick={() => app.createAffiliateLink(affiliateDestination, affiliateLabel)}>Create opaque link</Button>
        </div>
      </ModalFrame>
    );
  }

  if (app.modal === "create-space") {
    return (
      <ModalFrame title={spaceIntent ? "Name this Space" : "What are you creating?"} onClose={app.closeModal}>
        {!spaceIntent ? (
          <div className="modal-list">
            {SPACE_INTENTS.map((intent) => (
              <button key={intent} type="button" onClick={() => setSpaceIntent(intent)}>
                <GlyphMark name="plus" />
                <span><strong>{intent}</strong><small>Start with a sensible capability set</small></span>
                <span>›</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <Field label="Space name">
              <TextInput value={spaceName} onChange={(event) => setSpaceName(event.target.value)} placeholder={`${spaceIntent} Space`} />
            </Field>
            <div className="card-actions">
              <Button onClick={() => app.createSpace(spaceIntent, spaceName || `${spaceIntent}`)}>Create Space</Button>
              <Button variant="secondary" onClick={() => setSpaceIntent(null)}>Back</Button>
            </div>
          </>
        )}
      </ModalFrame>
    );
  }

  return null;
}
