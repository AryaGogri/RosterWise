"use client";
import { useState } from "react";
import type { State } from "../lib/workspace";
type Grant = { access_token?: string; error?: string };
type Identity = {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (result: Grant) => void;
        error_callback: () => void;
      }) => { requestAccessToken: () => void };
    };
  };
};
declare global {
  interface Window {
    google?: Identity;
  }
}
export function Sheets({ state }: { state: State }) {
  const id = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    [status, S] = useState(""),
    [link, L] = useState(""),
    [busy, B] = useState(false);
  if (!id) return null;
  async function send() {
    B(true);
    L("");
    try {
      if (!window.google) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://accounts.google.com/gsi/client";
          s.onload = () => resolve();
          s.onerror = () => reject(Error("Google sign-in unavailable"));
          document.head.append(s);
        });
      }
      const token = await new Promise<string>((resolve, reject) =>
        window
          .google!.accounts.oauth2.initTokenClient({
            client_id: id!,
            scope: "https://www.googleapis.com/auth/drive.file",
            callback: (r) =>
              r.access_token
                ? resolve(r.access_token)
                : reject(Error("Authorization declined")),
            error_callback: () => reject(Error("Sign-in closed")),
          })
          .requestAccessToken(),
      );
      const data = state.data,
        values = [
          ["Date", "Employee", "Brand", "Process", "Start", "End"],
          ...state.jobs.map((j) => [
            j.date,
            data.employees.find((e) => e.id === j.employee)?.name,
            data.brands.find((b) => b.id === j.brand)?.name,
            data.processes.find((p) => p.id === j.process)?.name,
            String(j.start),
            String(j.end),
          ]),
        ];
      const r = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          properties: { title: "RosterWise " + state.month },
          sheets: [
            {
              properties: { title: "Roster" },
              data: [
                {
                  rowData: values.map((row) => ({
                    values: row.map((stringValue) => ({
                      userEnteredValue: { stringValue: stringValue ?? "" },
                    })),
                  })),
                },
              ],
            },
          ],
        }),
      });
      if (!r.ok) throw Error("Google Sheets rejected the export");
      const out = await r.json();
      L(
        "https://docs.google.com/spreadsheets/d/" +
          encodeURIComponent(out.spreadsheetId) +
          "/edit",
      );
      S("Spreadsheet created");
    } catch (e) {
      S((e as Error).message);
    } finally {
      B(false);
    }
  }
  return (
    <div>
      <button disabled={busy} onClick={send}>
        Export to my Google Drive
      </button>
      <p role="status">
        {status}{" "}
        {link && (
          <a href={link} target="_blank" rel="noreferrer">
            Open spreadsheet
          </a>
        )}
      </p>
    </div>
  );
}
