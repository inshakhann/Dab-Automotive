import {Word} from "../lib/language";
import { useState } from "react";
import { Read, Form, api } from "./ui";
export function WorkshopInfo() {
  return (
    <Read path="workshop/details">
      {({ data: w }) => (
        <section className="card stack support-card">
          <h2 className="h3"><Word>Workshop & support</Word></h2>
          <div className="support-details">
            <p>{w.address}</p>
            <strong>{w.hours}</strong>
          </div>
          {w.rate != null && <p>Pickup · PKR {w.rate} per km</p>}
          <div className="actions support-actions">
            <a
              className="jump"
              href={w.map}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Google Maps ↗
            </a>
            {w.phone && (
              <a className="jump" href={"tel:" + w.phone}>
                Workshop emergency contact · {w.phone}
              </a>
            )}
          </div>
        </section>
      )}
    </Read>
  );
}
export function Translation({
  id,
  type,
}: {
  id: number;
  type: "product" | "chat" | "service";
}) {
  const [text, set] = useState("");
  return (
    <div>
      {text ? (
        <>
          <p dir="rtl" lang="ur">
            {text}
          </p>
          <button className="inline-link" onClick={() => set("")}>
            Hide translation
          </button>
        </>
      ) : (
        <Form
          quiet
          submit="Translate to Urdu"
          confirm="Send this text to Google Translate if enabled? The original stays unchanged."
          run={async () => {
            const r = await api("translate", "POST", {
              id,
              type,
              target: "ur",
            });
            if (!r.translated) throw Error("Translation unavailable.");
            set(r.translated);
          }}
        />
      )}
    </div>
  );
}
