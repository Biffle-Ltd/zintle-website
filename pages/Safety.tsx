import React from "react";
import { Link } from "react-router-dom";

export const Safety = () => (
  <div>
    <header className="znw-page-header">
      <div className="znw-wrap znw-narrow" style={{ textAlign: "center" }}>
        <div className="znw-eyebrow">🛡️ Safety Center</div>
        <h1 className="znw-h1">
          Built to be a <span className="grad-text">safe place to open up</span>
        </h1>
        <p className="znw-lede">
          Your safety comes first. We combine automated filtering with human
          review so conversations stay private, respectful and safe.
        </p>
        <nav className="znw-toc">
          {[
            ["#filtering", "AI filtering"],
            ["#labelled", "AI labelling"],
            ["#control", "Your chats"],
            ["#healthy", "Healthy use"],
            ["#child-safety", "Child safety"],
            ["#report", "Report & help"],
          ].map(([h, l]) => (
            <a key={h} href={h}>
              {l}
            </a>
          ))}
        </nav>
      </div>
    </header>

    <main style={{ padding: "38px 0 30px" }}>
      <div className="znw-wrap znw-narrow">
        <section className="znw-sec" id="filtering">
          <h2>
            <span className="em">🤖</span> AI content filtering
          </h2>
          <p className="intro">
            Our real-time AI scans text for harmful content, hate speech, and
            inappropriate behavior, blocking it before it reaches you.
          </p>
        </section>

        <section className="znw-sec" id="labelled">
          <h2>
            <span className="em">🏷️</span> Every persona is labelled AI
          </h2>
          <p>
            Our personas are AI, built and reviewed by the Zintle team. They
            never claim to be human. When creator personas launch, each will be
            built with the creator&apos;s consent and approval.
          </p>
        </section>

        <section className="znw-sec" id="control">
          <h2>
            <span className="em">🔐</span> Your chats, your control
          </h2>
          <p>
            Chats are encrypted in transit and at rest. You can view and delete
            what a persona remembers about you.
          </p>
        </section>

        <section className="znw-sec" id="healthy">
          <h2>
            <span className="em">🌿</span> Healthy use
          </h2>
          <p>
            We don&apos;t push spending at difficult moments, and personas
            encourage real-world connection.
          </p>
        </section>

        <section className="znw-sec" id="child-safety">
          <h2>
            <span className="em">🧒</span> Child Safety Standards
          </h2>
          <p className="intro">
            Zintle, operated by Sofnics Tech Labs Pvt. Ltd. (Sofnics Tech Labs),
            prohibits Child Sexual Abuse and Exploitation (CSAE) and Child
            Sexual Abuse Material (CSAM). Zintle is an 18+ platform. A minor is
            anyone under 18.
          </p>
          <ul className="znw-clean">
            <li>
              <span className="mk">✕</span> Sexual content involving minors is
              prohibited
            </li>
            <li>
              <span className="mk">✕</span> Any sexual depiction of a minor is
              prohibited
            </li>
            <li>
              <span className="mk">✕</span> Grooming, sexual conversations, or
              sexual role-play involving minors is prohibited
            </li>
            <li>
              <span className="mk">✕</span> Creating, requesting, sharing, or
              storing CSAM is prohibited
            </li>
            <li>
              <span className="mk">✕</span> AI-generated or fictional sexual
              content involving minors is prohibited
            </li>
          </ul>
          <p>
            Violations lead to content removal and account suspension. Confirmed
            CSAM is reported to the relevant authorities, including India&apos;s
            cybercrime process where required. Report concerns in the Zintle
            app, or email{" "}
            <a href="mailto:support@zintle.ai">support@zintle.ai</a>. Read the
            full <Link to="/child-safety">Child Safety Standards</Link>.
          </p>
        </section>

        <section className="znw-sec" id="report">
          <h2>
            <span className="em">🚩</span> Report and get help
          </h2>
          <p>
            You can report any chat in one tap. Flagged content is reviewed by
            people. If you&apos;re in distress, we point you to professional
            support and trusted helplines.
          </p>
          <div className="znw-dgrid">
            <div className="znw-dcard">
              <div className="dt">
                <div className="di">📧</div>
                <h4>Support</h4>
              </div>
              <div className="row">
                <span className="lbl">Safety reports &amp; account help</span>
                <span className="val">
                  <a href="mailto:support@zintle.ai">support@zintle.ai</a>
                </span>
              </div>
            </div>
            <div className="znw-dcard">
              <div className="dt">
                <div className="di">🧒</div>
                <h4>Child safety</h4>
              </div>
              <div className="row">
                Zero tolerance for CSAE. Read the full standards and how to
                report.
              </div>
            </div>
          </div>
        </section>

        <div className="znw-callout warn">
          <p>
            <span className="t">18+ only</span>
            Zintle is intended for users 18 and older. Guidance is for support
            and reflection — not a substitute for professional medical, legal or
            financial advice.
          </p>
        </div>

        <div style={{ textAlign: "center", margin: "32px 0 6px" }}>
          <Link
            to="/child-safety"
            className="pill pill-grad"
            style={{
              height: 50,
              padding: "0 30px",
              fontSize: 15,
              display: "inline-flex",
              alignItems: "center",
              marginRight: 12,
            }}
          >
            Child Safety Standards
          </Link>
          <Link
            to="/guidelines"
            className="pill pill-ghost"
            style={{
              height: 50,
              padding: "0 30px",
              fontSize: 15,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            Community Guidelines
          </Link>
        </div>
      </div>
    </main>
  </div>
);
