import React from "react";
import { Link } from "react-router-dom";

export const About = ({
  setShowLogin,
}: {
  setShowLogin?: (v: boolean) => void;
}) => (
  <div>
    <header className="znw-page-header">
      <div className="znw-wrap znw-narrow" style={{ textAlign: "center" }}>
        <div className="znw-eyebrow">✨ About Zintle</div>
        <h1 className="znw-h1">
          Everyone deserves{" "}
          <span className="grad-text">someone to turn to.</span>
        </h1>
        <p className="znw-lede">
          Zintle is a platform for AI personas: astrologers, storytellers,
          coaches and companions who are trained like professionals, speak your
          language and remember you. We&apos;re building for the next billion
          people coming online, starting in India.
        </p>
        <p
          style={{ fontSize: 15, fontStyle: "italic", marginTop: 14 }}
          className="grad-text"
        >
          Apni baat. Apni bhasha. Apna Zintle.
        </p>
        <nav className="znw-toc">
          {[
            ["#mission", "Our mission"],
            ["#believe", "What we believe"],
            ["#personas", "Our personas"],
            ["#learn", "How personas learn"],
            ["#creators", "For creators"],
            ["#access", "Coins & PRO"],
            ["#trust", "Trust & safety"],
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
        <section className="znw-sec" id="mission">
          <h2>
            <span className="em">🎯</span> Why we built Zintle
          </h2>
          <p className="intro">
            Most people have questions they can&apos;t ask anyone else: about
            love and marriage, career and money, family and faith, or simply a
            long, lonely night. Search results and generic chatbots give
            answers. They don&apos;t listen, don&apos;t remember and rarely
            speak your language.
          </p>
          <p>
            We built Zintle so every conversation feels personal, private and on
            your terms.
          </p>
          <div className="znw-callout">
            <p>
              <span className="t">Our vision</span>A world where everyone has
              someone to turn to: a trusted voice for every question, feeling
              and decision, in their own language, at any hour.
            </p>
          </div>
          <div className="znw-callout" style={{ marginTop: 12 }}>
            <p>
              <span className="t">Our mission</span>We build AI personas trained
              like professionals, and the platform that lets any creator or
              expert turn their knowledge into a digital self that serves
              millions.
            </p>
          </div>
        </section>

        <section className="znw-sec" id="believe">
          <h2>
            <span className="em">💡</span> What we believe
          </h2>
          <div className="znw-dgrid">
            {[
              [
                "🎓",
                "Trained, not prompted",
                "Every persona runs on a skill pack built by our creative AI architects. Quality is measured, not hoped for.",
              ],
              [
                "🗣️",
                "Native, not translated",
                "Hinglish first, then more Indian languages. Our personas think in culture, not just in words.",
              ],
              [
                "🧠",
                "Personal, not generic",
                "Personas remember your story, so every conversation picks up where the last one left off.",
              ],
              [
                "💸",
                "Fair by design",
                "No big upfront plans. Small top-ups for the moments that matter, the way India already pays.",
              ],
            ].map(([ic, h, p]) => (
              <div key={String(h)} className="znw-dcard">
                <div className="dt">
                  <div className="di">{ic}</div>
                  <h4>{h}</h4>
                </div>
                <div className="row">{p}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="znw-sec" id="personas">
          <h2>
            <span className="em">🌐</span> Our personas
          </h2>
          <p className="intro">
            One identity, one wallet, one memory of you, across every part of
            life.
          </p>
          <ul className="znw-clean">
            <li>
              <span className="mk">◆</span>{" "}
              <strong>Faith &amp; the stars.</strong> Kundli, astrology, tarot
              and numerology with personas like Reva and Aisha.
            </li>
            <li>
              <span className="mk">◆</span> <strong>Stories.</strong> Episodic
              drama and late-night tales, told by Ruhi in voice notes.
            </li>
            <li>
              <span className="mk">◆</span> <strong>Wellness.</strong> Daily
              routines and gentle accountability with Disha.
            </li>
            <li>
              <span className="mk">◆</span> <strong>Career &amp; life.</strong>{" "}
              Think through decisions, practise interviews and plan your next
              move.
            </li>
            <li>
              <span className="mk">◆</span> <strong>Friendship.</strong> Someone
              to share your day with, gossip with or lean on, anytime.
            </li>
          </ul>
        </section>

        <section className="znw-sec" id="learn">
          <h2>
            <span className="em">🧩</span> Trained like professionals
          </h2>
          <p>
            Professionals get better with practice. So do Zintle personas. Each
            one is built on Zintle PMS, our persona management system, with
            skills for its craft: how to read a chart, tell a story or coach a
            habit. Our team studies what helps people most, refines those skills
            and tests every update before it reaches you. The result is a
            persona that gets better at helping you, conversation after
            conversation.
          </p>
          <div className="znw-callout safe">
            <p>
              <span className="t">Always labelled AI</span>Every persona is AI,
              and we always tell you so.
            </p>
          </div>
        </section>

        <section className="znw-sec" id="creators">
          <h2>
            <span className="em">🎨</span> Your digital self, coming soon
          </h2>
          <p>
            We&apos;re opening Zintle PMS to creators, astrologers and coaches.
            Bring your face, voice and point of view. We build, run and
            monetise the persona, and you earn from every conversation.
          </p>
          <p>
            <Link to="/creators" style={{ color: "var(--pink)", fontWeight: 700 }}>
              Join the creator waitlist →
            </Link>
          </p>
        </section>

        <section className="znw-sec" id="access">
          <h2>How access works</h2>
          <div className="znw-dgrid">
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
                <h4>Coins</h4>
              </div>
              <div className="row">
                A simple wallet for pay-per-use moments. Top up from small
                amounts to unlock deeper conversations, voice notes and photos,
                or send a gift to a persona you love.
              </div>
            </div>
            <div className="znw-dcard">
              <div className="dt">
                <div className="di">⭐</div>
                <h4>Zintle PRO</h4>
              </div>
              <div className="row">
                An affordable plan for regulars, with priority access and bonus
                coins every month. Weekly and monthly options.
              </div>
            </div>
          </div>
          <div className="znw-stats3" style={{ marginTop: 18 }}>
            <div className="znw-stat3">
              <div className="n grad-text">24×7</div>
              <div className="l">Always available</div>
            </div>
            <div className="znw-stat3">
              <div className="n grad-text">Unified</div>
              <div className="l">Wallet and memory across every topic</div>
            </div>
            <div className="znw-stat3">
              <div className="n grad-text">₹2</div>
              <div className="l">Trial to start</div>
            </div>
          </div>
        </section>

        <section className="znw-sec" id="trust">
          <h2>
            <span className="em">🛡️</span> Trust &amp; responsible companionship
          </h2>
          <p>
            In emotional and faith topics, trust comes first. Every persona is
            labelled AI. Zintle is for adults 18+. Intimate personas are
            age-gated and kept separate. We guard against unhealthy dependency,
            never place paywalls at moments of distress, and point people to
            professional help when it matters. Zintle is for support and
            reflection, not a substitute for medical, legal or financial
            advice.
          </p>
        </section>

        <div className="znw-final" style={{ marginTop: 8 }}>
          <h2>Your conversation starts here</h2>
          <p>Whatever&apos;s on your mind tonight, someone is ready to listen.</p>
          <button
            type="button"
            className="pill pill-grad"
            style={{ height: 50, padding: "0 30px", fontSize: 15 }}
            onClick={() => setShowLogin?.(true)}
          >
            Start your first chat
          </button>
        </div>
      </div>
    </main>
  </div>
);
