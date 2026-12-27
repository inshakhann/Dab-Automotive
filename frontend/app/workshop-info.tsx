import {Word,useTranslate} from "../lib/language";
import { useState } from "react";
import { Read, Form, Link, api, useData } from "./ui";
export function SiteFooter() {
  const { data } = useData("workshop/details");
  const w = data.data;
  return (
    <footer className="site-footer">
      <div>
        <strong>DAB Automotive</strong>
        {w && (
          <p>
            <bdi>{w.address}</bdi>
            <br />
            <bdi><Word>{w.hours}</Word></bdi>
          </p>
        )}
      </div>
      <div className="actions">
        <Link to="services">Services</Link>
        <Link to="store">Parts store</Link>
        <Link to="assistant">Ask DAB</Link>
        {w?.phone && (
          <a className="jump" href={"tel:" + w.phone}><bdi>{w.phone}</bdi></a>
        )}
      </div>
    </footer>
  );
}
export function WorkshopInfo() {
  const tr = useTranslate();
  return (
    <Read path="workshop/details">
      {({ data: w }) => (
        <section className="card stack support-card">
          <h2 className="h3"><Word>Workshop & support</Word></h2>
          <div className="support-details">
            <p><bdi>{w.address}</bdi></p>
            <strong><bdi><Word>{w.hours}</Word></bdi></strong>
          </div>
          {w.rate != null && <p>{tr("Pickup: PKR {rate} per km").replace("{rate}", w.rate)}</p>}
          <div className="actions support-actions">
            <a
              className="jump"
              href={w.map}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Word>Open Google Maps ↗</Word>
            </a>
            {w.phone && (
              <a className="jump" href={"tel:" + w.phone}>
                <Word>Workshop emergency contact</Word> · <bdi>{w.phone}</bdi>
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
