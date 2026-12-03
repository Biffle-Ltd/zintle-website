import React from "react";
import { CREATOR_WAITLIST_MAILTO } from "../utils/routeMeta";

const WAITLIST_FIELDS = [
  "Name",
  "Handle and platform",
  "Follower count",
  "Niche",
  "Language",
  "Email or WhatsApp",
];

export const Creators = () => (
  <div>
    <header className="znw-page-header">
      <div className="znw-wrap znw-narrow" style={{ textAlign: "center" }}>
        <div className="znw-eyebrow">🎨 For creators</div>
        <h1 className="znw-h1">
          Your digital self,{" "}
          <span className="grad-text">working for you.</span>
        </h1>
        <p className="znw-lede">
          Your followers want the one thing you can&apos;t give at scale: a
          reply. Zintle builds a persona with your face, your voice and your
          point of view, so you can talk to thousands of fans at once and earn
          from every conversation.
        </p>
        <div style={{ marginTop: 22 }}>
          <a
            href="#c-join"
            className="pill pill-grad"
            style={{
              height: 50,
              padding: "0 30px",
              fontSize: 15,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            Join the creator waitlist
          </a>
        </div>
      </div>
    </header>

    <main style={{ padding: "38px 0 30px" }}>
      <div className="znw-wrap znw-narrow">
        <section className="znw-sec">
          <h2>The creator&apos;s ceiling</h2>
          <div className="znw-dgrid znw-dgrid-3">
            <div className="znw-dcard">
              <div className="dt">
                <div className="di">📉</div>
                <h4>Brand deals come and go</h4>
              </div>
              <div className="row">Income restarts from zero every campaign.</div>
            </div>
            <div className="znw-dcard">
              <div className="dt">
                <div className="di">
                  <img
                    src="/coin-store/zintle-balance-coin.png"
                    alt=""
                    width={28}
                    height={28}
                  />
                </div>
                <h4>Platform payouts are thin</h4>
              </div>
              <div className="row">
                You earn fractions of a rupee per view, on an audience you
                don&apos;t own.
              </div>
            </div>
            <div className="znw-dcard">
              <div className="dt">
                <div className="di">⏳</div>
                <h4>Your time runs out</h4>
              </div>
              <div className="row">
                Fans want a reply. You only have so many hours in a day.
              </div>
            </div>
          </div>
        </section>

        <section className="znw-sec">
          <h2>How it works</h2>
          <div className="znw-steps-row" style={{ marginTop: 14 }}>
            {[
              [
                "1",
                "Tell us who you are",
                "A guided interview captures your story, voice and boundaries.",
              ],
              [
                "2",
                "We build your persona",
                "Your likeness, voice and a skill pack tuned to your niche.",
              ],
              [
                "3",
                "You approve everything",
                "Nothing goes live until you sign off on how your persona speaks.",
              ],
              [
                "4",
                "Share and earn",
                "Put your persona link in your bio. You earn from every paid conversation.",
              ],
            ].map(([n, h, p]) => (
              <div key={n} className="znw-how-step">
                <div className="n">{n}</div>
                <h4>{h}</h4>
                <p>{p}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="znw-sec">
          <h2>You bring two things. We build the rest.</h2>
          <div className="znw-dgrid">
            <div className="znw-dcard">
              <div className="dt">
                <h4>You bring</h4>
              </div>
              <ul className="znw-clean">
                <li>
                  <span className="mk">✓</span> Your face and your voice
                </li>
                <li>
                  <span className="mk">✓</span> Your point of view
                </li>
                <li>
                  <span className="mk">✓</span> Your audience
                </li>
              </ul>
            </div>
            <div className="znw-dcard">
              <div className="dt">
                <h4>Zintle builds</h4>
              </div>
              <ul className="znw-clean">
                <li>
                  <span className="mk">✓</span> Your persona, its skills and
                  memory
                </li>
                <li>
                  <span className="mk">✓</span> Safety and age controls
                </li>
                <li>
                  <span className="mk">✓</span> Payments, payouts and an
                  earnings dashboard
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="znw-sec">
          <h2>
            <span className="em">🛡️</span> Your likeness, your rules
          </h2>
          <div className="znw-dgrid">
            {[
              [
                "You own your likeness",
                "Your licence is revocable. Leave, and your persona retires with you.",
              ],
              [
                "You set the limits",
                "Topics, tone and boundaries are built into your persona before launch.",
              ],
              [
                "Always labelled AI",
                "Fans always know they're talking to your AI persona.",
              ],
              [
                "Safe by default",
                "18+ controls, crisis handling and human review come built in.",
              ],
            ].map(([h, p]) => (
              <div key={h} className="znw-dcard">
                <div className="dt">
                  <h4>{h}</h4>
                </div>
                <div className="row">{p}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="znw-sec">
          <h2>Who it&apos;s for</h2>
          <div className="znw-vgrid" style={{ marginTop: 14 }}>
            {[
              ["🔮", "Astrologers & tarot readers"],
              ["🧘", "Fitness & wellness coaches"],
              ["🎙️", "Storytellers & voice artists"],
              ["🚀", "Career & relationship coaches"],
              ["🗣️", "Regional-language creators"],
              ["🎬", "Entertainment creators"],
            ].map(([ic, h]) => (
              <div key={h} className="znw-vcard">
                <div className="znw-vemoji">{ic}</div>
                <h3>{h}</h3>
              </div>
            ))}
          </div>
        </section>

        <section className="znw-sec">
          <h2>Questions</h2>
          <div className="znw-faq">
            <details>
              <summary>Do I need to be online?</summary>
              <p>
                No. Your persona works around the clock. You decide its hours
                and limits.
              </p>
            </details>
            <details>
              <summary>How do I get paid?</summary>
              <p>
                You earn a share of every paid conversation, with a transparent
                monthly payout.
              </p>
            </details>
            <details>
              <summary>Can I stop anytime?</summary>
              <p>Yes. Revoke your licence and your persona is retired.</p>
            </details>
            <details>
              <summary>Is it only for big creators?</summary>
              <p>
                No. We look for a clear niche and an engaged audience, not just
                follower count.
              </p>
            </details>
          </div>
        </section>

        <section className="znw-sec" id="c-join">
          <h2>Be one of our first creators.</h2>
          <p>
            We&apos;re onboarding a small first cohort, one creator per niche.
          </p>
          <p>
            Include your name, handle and platform, follower count, niche,
            language, and email or WhatsApp.
          </p>
          <div className="znw-form-embed">
            <p>
              Send those details to{" "}
              <a href="mailto:partnerships@zintle.ai">partnerships@zintle.ai</a>
            </p>
            <ul>
              {WAITLIST_FIELDS.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
            <a
              href={CREATOR_WAITLIST_MAILTO}
              className="pill pill-grad"
              style={{
                height: 50,
                padding: "0 30px",
                fontSize: 15,
                display: "inline-flex",
                alignItems: "center",
                marginTop: 8,
              }}
            >
              Join the creator waitlist
            </a>
          </div>
        </section>
      </div>
    </main>
  </div>
);
