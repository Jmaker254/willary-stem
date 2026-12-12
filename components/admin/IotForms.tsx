"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  createDevice,
  createIotClient,
  inviteIotUser,
  regenerateDeviceSecret,
  updateDevice,
  updateIotClient,
  updateMetric,
  type DeviceSecretState,
} from "@/actions/admin/iot";
import { IDLE } from "@/lib/form";
import FormMessage from "@/components/forms/FormMessage";
import SubmitButton from "@/components/forms/SubmitButton";

export function CreateClientForm() {
  const [state, action] = useActionState(createIotClient, IDLE);
  return (
    <form action={action} className="admin-form">
      <div className="grid grid--2">
        <div className="field">
          <label htmlFor="c-name">Client name</label>
          <input id="c-name" name="name" required placeholder="e.g. Adano Farm, St Mary's School" />
        </div>
        <div className="field">
          <label htmlFor="c-contact">Contact person</label>
          <input id="c-contact" name="contactName" />
        </div>
        <div className="field">
          <label htmlFor="c-email">Contact email</label>
          <input id="c-email" name="contactEmail" type="email" />
        </div>
        <div className="field">
          <label htmlFor="c-phone">Phone</label>
          <input id="c-phone" name="phone" />
        </div>
      </div>
      <SubmitButton>Create client</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function ClientEditForm({
  client,
}: {
  client: {
    id: string;
    name: string;
    contactName: string | null;
    contactEmail: string | null;
    phone: string | null;
    notes: string | null;
    alertEmails: string[];
    active: boolean;
  };
}) {
  const [state, action] = useActionState(updateIotClient.bind(null, client.id), IDLE);
  return (
    <form action={action} className="admin-form">
      <div className="grid grid--2">
        <div className="field">
          <label htmlFor="ce-name">Client name</label>
          <input id="ce-name" name="name" required defaultValue={client.name} />
        </div>
        <div className="field">
          <label htmlFor="ce-contact">Contact person</label>
          <input id="ce-contact" name="contactName" defaultValue={client.contactName ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="ce-email">Contact email</label>
          <input id="ce-email" name="contactEmail" type="email" defaultValue={client.contactEmail ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="ce-phone">Phone</label>
          <input id="ce-phone" name="phone" defaultValue={client.phone ?? ""} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="ce-alerts">Extra alert emails (one per line) — people who get alerts but don&apos;t log in</label>
        <textarea id="ce-alerts" name="alertEmails" rows={2} defaultValue={client.alertEmails.join("\n")} />
      </div>
      <div className="field">
        <label htmlFor="ce-notes">Private notes</label>
        <textarea id="ce-notes" name="notes" rows={2} defaultValue={client.notes ?? ""} />
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
        <input type="checkbox" name="active" defaultChecked={client.active} /> Active (unticking hides the dashboard and
        stops accepting data)
      </label>
      <SubmitButton>Save client</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function InviteUserForm({ clientId }: { clientId: string }) {
  const [state, action] = useActionState(inviteIotUser.bind(null, clientId), IDLE);
  return (
    <form action={action} className="admin-form iot-inline-form">
      <div className="field">
        <label htmlFor="iu-name">Name</label>
        <input id="iu-name" name="name" required />
      </div>
      <div className="field">
        <label htmlFor="iu-email">Email</label>
        <input id="iu-email" name="email" type="email" required />
      </div>
      <SubmitButton>Give access &amp; email invite</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

function SecretReveal({ state }: { state: DeviceSecretState }) {
  const [copied, setCopied] = useState("");
  if (state.status !== "ok" || !state.secret) return null;
  const copy = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(label);
  };
  return (
    <div className="iot-secret" role="status">
      <p>
        <strong>Copy the device key now — it is shown only once.</strong> If it&apos;s lost, create a new one.
      </p>
      <dl>
        <dt>Device ID</dt>
        <dd>
          <code>{state.deviceKey}</code>
          <button type="button" className="btn-link" onClick={() => copy("id", state.deviceKey!)}>
            {copied === "id" ? "copied" : "copy"}
          </button>
        </dd>
        <dt>Device key</dt>
        <dd>
          <code>{state.secret}</code>
          <button type="button" className="btn-link" onClick={() => copy("key", state.secret!)}>
            {copied === "key" ? "copied" : "copy"}
          </button>
        </dd>
      </dl>
      {state.deviceId && (
        <p>
          <Link href={`/admin/iot/devices/${state.deviceId}`}>Open the device page for the firmware example →</Link>
        </p>
      )}
    </div>
  );
}

export function CreateDeviceForm({ clientId }: { clientId: string }) {
  const [state, action] = useActionState(createDevice.bind(null, clientId), IDLE as DeviceSecretState);
  return (
    <>
      <form action={action} className="admin-form iot-inline-form">
        <div className="field">
          <label htmlFor="cd-name">Device name</label>
          <input id="cd-name" name="name" required placeholder="e.g. Tank 1, Plot A soil" />
        </div>
        <div className="field">
          <label htmlFor="cd-loc">Location</label>
          <input id="cd-loc" name="location" placeholder="optional" />
        </div>
        <div className="field" style={{ maxWidth: 130 }}>
          <label htmlFor="cd-int">Reports every (s)</label>
          <input id="cd-int" name="intervalSec" type="number" min={30} max={3600} defaultValue={60} />
        </div>
        <SubmitButton>Add device</SubmitButton>
      </form>
      {state.status === "error" && <FormMessage state={state} />}
      <SecretReveal state={state} />
    </>
  );
}

export function RegenerateSecretForm({ deviceId }: { deviceId: string }) {
  const [state, action] = useActionState(regenerateDeviceSecret.bind(null, deviceId), IDLE as DeviceSecretState);
  return (
    <>
      <form
        action={action}
        onSubmit={(e) => {
          if (!confirm("Create a new key? The device stops sending until its firmware is updated with the new key.")) e.preventDefault();
        }}
      >
        <SubmitButton className="btn btn--ghost btn--sm">Create a new device key</SubmitButton>
      </form>
      <SecretReveal state={{ ...state, deviceId: undefined }} />
    </>
  );
}

export function DeviceEditForm({
  device,
}: {
  device: { id: string; name: string; location: string | null; intervalSec: number; active: boolean };
}) {
  const [state, action] = useActionState(updateDevice.bind(null, device.id), IDLE);
  return (
    <form action={action} className="admin-form iot-inline-form">
      <div className="field">
        <label htmlFor="de-name">Name</label>
        <input id="de-name" name="name" required defaultValue={device.name} />
      </div>
      <div className="field">
        <label htmlFor="de-loc">Location</label>
        <input id="de-loc" name="location" defaultValue={device.location ?? ""} />
      </div>
      <div className="field" style={{ maxWidth: 130 }}>
        <label htmlFor="de-int">Reports every (s)</label>
        <input id="de-int" name="intervalSec" type="number" min={30} max={3600} defaultValue={device.intervalSec} />
      </div>
      <label style={{ display: "flex", gap: 6, alignItems: "center", alignSelf: "center" }}>
        <input type="checkbox" name="active" defaultChecked={device.active} /> Active
      </label>
      <SubmitButton>Save</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function MetricRowForm({
  m,
}: {
  m: { id: number; key: string; label: string; unit: string; decimals: number; order: number; hidden: boolean; alertMin: number | null; alertMax: number | null };
}) {
  const [state, action] = useActionState(updateMetric.bind(null, m.id), IDLE);
  return (
    <form action={action} className="iot-metric-row">
      <code title="Key sent by the device">{m.key}</code>
      <input name="label" defaultValue={m.label} aria-label="Label" placeholder="Label" />
      <input name="unit" defaultValue={m.unit} aria-label="Unit" placeholder="unit" style={{ width: 70 }} />
      <input name="decimals" type="number" min={0} max={4} defaultValue={m.decimals} aria-label="Decimals" style={{ width: 56 }} />
      <input name="alertMin" type="number" step="any" defaultValue={m.alertMin ?? ""} aria-label="Alert below" placeholder="min" style={{ width: 80 }} />
      <input name="alertMax" type="number" step="any" defaultValue={m.alertMax ?? ""} aria-label="Alert above" placeholder="max" style={{ width: 80 }} />
      <input name="order" type="number" defaultValue={m.order} aria-label="Order" style={{ width: 56 }} />
      <label className="iot-metric-row__hide">
        <input type="checkbox" name="hidden" defaultChecked={m.hidden} /> hide
      </label>
      <SubmitButton className="btn btn--ghost btn--sm">Save</SubmitButton>
      {state.status !== "idle" && <span className={`iot-metric-row__msg ${state.status === "ok" ? "is-ok" : "is-error"}`}>{state.message}</span>}
    </form>
  );
}
