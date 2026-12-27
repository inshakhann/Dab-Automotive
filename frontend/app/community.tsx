import {Word} from "../lib/language";
import { Translation } from "./workshop-info";
import { useState } from "react";
import { Button } from "../components/controls";
import {
  Act,
  api,
  choose,
  Facts,
  Form,
  Link,
  List,
  Read,
  today,
  type Row,
} from "./ui";
import type { Role } from "../lib/navigation";
function Assistant({ customer }: { customer: boolean }) {
  const [conversation, set] = useState<Row>(),
    [messages, write] = useState<Row[]>([]),
    [booking, mode] = useState(false);
  const state = conversation?.state;
  return (
    <section className="card stack assistant-screen">
      <header className="assistant-heading">
        <span className="auth-emblem" aria-hidden="true">DAB</span>
      <p>
        <Word>
          {customer
            ? "Ask about our packages, prices, parts and opening hours, or your booking and repair status."
            : "Ask about our packages, prices, parts and opening hours."}
        </Word>{" "}
        <Word>For a fault with your car, please speak to a mechanic.</Word>
      </p>
      </header>
      {customer && (
        <div className="actions assistant-actions">
          <Button
            variant="outline"
            onClick={() => {
              mode(!booking);
              set(undefined);
              write([]);
            }}
          >
            {booking ? "Return to questions" : "Start booking dialogue"}
          </Button>
          <Link to="book"><Word>Book manually</Word></Link>
        </div>
      )}
      {booking && (
        <p className="assistant-booking-note">
          Enter your saved plate, exact package name, YYYY-MM-DD HH:mm in
          Pakistan time and “workshop drop-off” or “pickup from” with the
          address. Request pickup separately after booking.
        </p>
      )}
      <div className="stack conversation-stream" aria-live="polite">
        {messages.map((m, i) => (
          <div className="inset conversation-turn" key={i}>
            <p className="conversation-question text-muted">{m.question}</p>
            <p dir="auto" className="conversation-answer whitespace-pre-line">
              {m.answer}
            </p>
            {m.id && <Translation type="chat" id={m.id} />}
          </div>
        ))}
      </div>
      {state?.booking_id ? (
        <Link to="myBookings">View booked appointment #{state.booking_id}</Link>
      ) : (
        <>
          <Form
            fields={[
              {
                name: "content",
                label: booking ? "Booking details" : "Question",
              },
            ]}
            submit="Send"
            quiet
            clear
            run={async (v) => {
              const r = await api(
                "agents/" + (booking ? "booking" : "general") + "/message",
                "POST",
                { ...v, conversation_id: conversation?.id },
              );
              set(r.conversation);
              write([
                ...messages,
                {
                  question: v.content,
                  answer: r.agentMessage?.content || r.reply,
                  id: r.agentMessage?.id,
                },
              ]);
            }}
          />
          {state?.confirmation_id && (
            <Form
              submit="Reserve appointment"
              confirm="Approve the latest booking summary and reserve this time?"
              quiet
              run={async () => {
                const r = await api(
                  "agents/conversations/" + conversation?.id + "/book",
                  "POST",
                  { confirmed: true, confirmation_id: state.confirmation_id },
                );
                set({ state: { booking_id: r.booking.booking_id } });
              }}
            />
          )}
        </>
      )}
      {customer && (
        <details>
          <summary><Word>Past conversations</Word></summary>
          <List
            path="agents/conversations"
            render={(c) => (
              <details className="conversation-history-item">
                <summary>
                  {c.agent_type} #{c.id}
                </summary>
                <List
                  path={"agents/conversations/" + c.id}
                  render={(m) => (
                    <article
                      className="conversation-message"
                      data-sender={m.sender}
                    >
                      <b>{m.sender === "USER" ? "You" : "DAB"}</b>
                      <p dir="auto">{m.content}</p>
                      <Translation type="chat" id={m.id} />
                    </article>
                  )}
                />
                {c.agent_type === "BOOKING" && !c.state?.booking_id && (
                  <Form
                    quiet
                    submit="Resume booking"
                    run={async () => {
                      const r = await api(
                        "agents/conversations/" + c.id + "?limit=100",
                      );
                      mode(true);
                      set(r.conversation);
                      write(
                        r.messages.map((m: Row) =>
                          m.sender === "USER"
                            ? { question: m.content }
                            : { answer: m.content },
                        ),
                      );
                      window.scrollTo(0, 0);
                    }}
                  />
                )}
              </details>
            )}
          />
        </details>
      )}
    </section>
  );
}
export function ReviewForm({
  booking,
  product,
  name,
}: {
  booking?: number;
  product?: number;
  name?: string;
}) {
  const [done, set] = useState(false);
  if (done) return <Link to="reviews"><Word>View my reviews</Word></Link>;
  return (
    <details className="inset">
      <summary>
        {product
          ? "Review " + (name || "product #" + product)
          : "Review service"}
      </summary>
      <Form
        fields={[
          choose("rating", ["5", "4", "3", "2", "1"], "Stars (5 is best)"),
          "comment",
        ]}
        submit="Post review"
        confirm="Publish this rating and comment?"
        run={async (v) => {
          await api("reviews", "POST", {
            comment: v.comment,
            rating: Number(v.rating),
            ...(product
              ? { target_type: "PRODUCT", product_id: product }
              : { target_type: "SERVICE", booking_id: booking }),
          });
          set(true);
        }}
      />
    </details>
  );
}
function Reviews({ role }: { role: Role }) {
  const owner = role === "owner",
    customer = role === "customer";
  const [insight, set] = useState(""),
    [hidden, toggle] = useState(false);
  return (
    <section className="screen-reviews">
      {customer ? (
        <details className="card review-entry">
          <summary><Word>Write a review</Word></summary>
          <p>
            Open a completed appointment or a delivered order and choose Review.
          </p>
          <div className="actions">
            <Link to="myBookings">My bookings</Link>
            <Link to="myOrders">My orders</Link>
          </div>
        </details>
      ) : (
        <details className="card review-insights">
          <summary><Word>Sentiment results</Word></summary>
          <Form
            fields={[
              choose(
                "sentiment",
                ["POSITIVE", "NEGATIVE", "NEUTRAL"],
                undefined,
                true,
              ),
              "product_id:number?",
              "booking_id:number?",
              "start_date:date?",
              "end_date:date?",
            ]}
            quiet
            submit="Filter insights"
            run={async (v) => set(new URLSearchParams(v).toString())}
          />
          <Read path={"reviews/insights?" + insight}>
            {(r) => <Facts data={r} omit={["success"]} />}
          </Read>
        </details>
      )}
      <p>
        Urdu review translation uses the configured review provider. Google
        Translate is unavailable.
      </p>
      {owner && (
        <Button variant="outline" onClick={() => toggle(!hidden)}>
          {hidden ? "Show published reviews" : "Show hidden reviews"}
        </Button>
      )}
      <List
        key={String(hidden)}
        path={"reviews" + (hidden ? "?hidden=true" : "")}
        filters={[
          choose("target_type", ["SERVICE", "PRODUCT"], undefined, true),
          choose("lang", ["en", "ur"], "Review language", true),
          "product_id:number?",
          "booking_id:number?",
        ]}
        render={(r, refresh) => (
          <article className="review-record" data-flagged={Boolean(r.is_flagged)}>
            <h2 className="h3">
              {r.rating} / 5 · {r.author_name}
            </h2>
            <p dir="auto">{r.comment}</p>
            <Facts data={r} omit={["rating", "comment", "author_name"]} />
            {(owner || role === "store_manager") && !r.is_flagged && (
              <Form
                fields={["reason"]}
                submit="Flag review"
                run={async (v) => {
                  await api("reviews/" + r.id + "/flag", "PUT", v);
                  refresh();
                }}
              />
            )}
            {owner && (
              <Act
                label={hidden ? "Restore review" : "Hide review"}
                confirm="Change public visibility?"
                body={{ hidden: !hidden }}
                path={"reviews/" + r.id + "/visibility"}
                refresh={refresh}
              />
            )}
          </article>
        )}
      />
    </section>
  );
}
export default function Community({
  view,
  role,
}: {
  view: string;
  role: Role;
}) {
  if (view === "assistant") return <Assistant customer={role === "customer"} />;
  if (view === "reviews") return <Reviews role={role} />;
  return (
    <section className="screen-reminders">
      <div className="card reminder-composer">
      <Form
        fields={[
          "service_type",
          { name: "due_date", type: "date", min: today() },
          "vehicle_info?",
          "notes?",
        ]}
        submit="Add reminder"
        run={async (v) => {
          await api("agents/reminders", "POST", v);
          location.reload();
        }}
      />
      </div>
      <List
        path="agents/reminders"
        render={(r, refresh) => (
          <article className="reminder-record">
            <Facts data={r} />
            <Act
              path={"agents/reminders/" + r.id}
              label="Delete reminder"
              confirm="Remove this reminder?"
              method="DELETE"
              danger
              refresh={refresh}
            />
          </article>
        )}
      />
    </section>
  );
}
