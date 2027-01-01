import type { Metadata } from "next";
import {
  LegalDocument,
  LegalSection,
} from "@/components/legal/LegalDocument";

export const metadata: Metadata = {
  title: "Privacy Policy | Halo",
};

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy" effectiveDate="December 31, 2026">
      <LegalSection title="About Halo">
        <p>
          Halo is a free communication confidence-building platform founded by
          Zainab Alam. Our mission is to help people become more comfortable
          expressing themselves through guided speaking exercises, personal
          reflection, and AI-powered feedback.
        </p>
        <p>
          We believe your voice and personal experiences deserve to be treated
          with care.
        </p>
        <p>
          Halo is not a therapy service, medical provider, diagnostic tool, or
          emergency response service.
        </p>
      </LegalSection>

      <LegalSection title="1. Eligibility and younger users">
        <p>
          Halo is intended for individuals aged 13 and older, with an initial
          focus on users in the United States.
        </p>
        <p>
          Users between the ages of 13 and 17 must receive permission from a
          parent or legal guardian before practicing.
        </p>
        <p>
          We request your birth month and year to determine eligibility. Where
          parental permission is required, we also request a parent or
          guardian&apos;s email address and send a permission link. Practice
          stays locked until that link is used.
        </p>
        <p>Children under 13 are not permitted to use Halo&apos;s practice features.</p>
        <p>Additional regional eligibility requirements may apply.</p>
      </LegalSection>

      <LegalSection title="2. Information we collect">
        <p>Depending on how you use Halo, we may collect:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Your first name, email address, username, and account identifiers.</li>
          <li>Your birth month and year and parental permission information.</li>
          <li>Voice recordings and transcripts.</li>
          <li>Speaking exercises, written reflections, and responses.</li>
          <li>AI-generated feedback and communication progress metrics.</li>
          <li>Optional self-reported comfort check-ins.</li>
          <li>Scenario activity, Journey history, and practice progress.</li>
          <li>Connections, recommendations, reports, and account preferences.</li>
          <li>
            Technical information necessary to operate, secure, and maintain the
            platform.
          </li>
        </ul>
        <p>
          Guest users receive an anonymous account identifier to support their
          practice experience.
        </p>
        <p>
          Professional accounts may also provide their professional role,
          organization, and verification information.
        </p>
      </LegalSection>

      <LegalSection title="3. How we use your information">
        <p>We use information to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Provide and personalize your practice experience.</li>
          <li>Generate speaking feedback and suggested exercises.</li>
          <li>Help you understand changes in your communication over time.</li>
          <li>Maintain your account and practice history.</li>
          <li>Manage eligibility and parental permission.</li>
          <li>Facilitate connections and scenario recommendations.</li>
          <li>
            Protect the platform, investigate reports, and address technical
            problems.
          </li>
          <li>Communicate with you about your account.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Recordings and artificial intelligence">
        <p>
          When you record a speaking exercise, your audio is stored in private
          storage.
        </p>
        <p>
          Halo processes recordings automatically to provide transcription,
          feedback, storage, and deletion. That automated processing is separate
          from a person opening or listening to your recordings.
        </p>
        <p>
          Halo does not provide administrator tools for viewing, playing, or
          reading users&apos; private recordings, transcripts, or personal
          reflections.
        </p>
        <p>
          Halo uses OpenAI to convert your recordings into written transcripts.
          Raw audio is sent to the transcription service. The intended default
          transcription model is gpt-transcribe.
        </p>
        <p>
          A separate AI analysis process uses transcripts, exercise context, and
          available communication metrics to generate personalized feedback. This
          process may also support recording comparisons, scenario recommendations,
          and My Voice summaries. The intended default analysis model is
          gpt-6.2-sol. The analysis model does not receive the raw audio file.
        </p>
        <p>
          Some browsers may use their own speech recognition services to provide
          live transcription.
        </p>
        <p>
          Halo may use automated moderation and pseudonymous safety identifiers
          to support safer AI experiences.
        </p>
        <p>
          AI-generated feedback may be inaccurate or incomplete. Halo does not
          use voice patterns to diagnose mental health conditions or determine
          your personality or emotional state.
        </p>
      </LegalSection>

      <LegalSection title="5. Communication metrics and comfort check-ins">
        <p>
          Halo may calculate speaking characteristics such as pacing, pauses,
          duration, and variation in vocal delivery.
        </p>
        <p>
          Where supported, acoustic measurements are calculated on your device,
          and derived measurements are stored.
        </p>
        <p>
          You may also choose to report how comfortable you felt during an
          exercise.
        </p>
        <p>
          Comfort check-ins are personal self-reports, not clinical assessments
          or psychological diagnoses.
        </p>
      </LegalSection>

      <LegalSection title="6. Professionals and connections">
        <p>
          Verified professional accounts can connect with users and recommend
          relevant scenarios.
        </p>
        <p>
          Connecting with a professional does not give that professional access
          to your private recordings, transcripts, Journey history, AI analyses,
          My Voice summaries, or comfort check-ins.
        </p>
        <p>
          Connection and recommendation information may be visible to the people
          involved.
        </p>
      </LegalSection>

      <LegalSection title="7. Third-party services">
        <p>
          Halo relies on technology providers to operate its services, including:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Supabase:</strong> Authentication, database services, and
            recording storage.
          </li>
          <li>
            <strong>OpenAI:</strong> Transcription, AI feedback, and automated
            safety processing.
          </li>
          <li>
            <strong>Vercel:</strong> Website hosting and application
            infrastructure.
          </li>
          <li>
            <strong>Resend:</strong> Account-related and parental permission
            emails.
          </li>
          <li>
            <strong>PostHog:</strong> Product analytics, when enabled.
          </li>
        </ul>
        <p>
          These providers may process information necessary to deliver their
          respective services. Their handling and retention of information are
          subject to applicable agreements and settings.
        </p>
      </LegalSection>

      <LegalSection title="8. Cookies and analytics">
        <p>
          Halo uses cookies and browser storage to maintain account sessions,
          preferences, and essential functionality.
        </p>
        <p>
          Halo keeps an anonymous daily count of website visits. This count
          does not use cookies and does not store your IP address, account,
          or the pages you view.
        </p>
        <p>
          Other nonessential product analytics are disabled by default. When enabled,
          analytics are designed to exclude voice recordings, transcripts,
          private reflections, and sensitive search content.
        </p>
        <p>
          Technical logs may be generated to maintain the reliability and
          security of the platform.
        </p>
      </LegalSection>

      <LegalSection title="9. Data storage and security">
        <p>
          Halo uses private recording storage, account-based access controls, and
          authorization safeguards designed to protect personal information.
        </p>
        <p>
          Your private recordings, transcripts, and personal reflections are for
          you. Halo&apos;s founder does not have a personal viewing or listening
          area for this content. Halo does not offer administrator features that
          play recordings or display those private materials.
        </p>
        <p>
          Access is limited by technical safeguards where the system allows it.
          Recordings are stored in a private bucket. A signed-in user can read
          only files stored under that user&apos;s own account folder. Playback
          uses short-lived links created with the signed-in user&apos;s session.
          Database rules keep each user&apos;s practice records tied to that
          account.
        </p>
        <p>Automated systems still need to handle this content to run Halo:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>OpenAI receives raw audio to create a transcript.</li>
          <li>
            Halo&apos;s servers may download a stored recording to complete
            transcription or recover speaking measurements.
          </li>
          <li>
            Private storage keeps the recording until you delete it or the
            account is removed.
          </li>
          <li>
            Backups and provider systems may retain copies for a limited time.
          </li>
        </ul>
        <p>
          These steps are automated processing, storage, or backup. They are not
          a founder review of your practice.
        </p>
        <p>
          Halo&apos;s hosting and database providers use privileged
          infrastructure credentials to operate, secure, back up, and repair the
          service. Those credentials can technically reach stored data,
          including recordings and transcripts. Halo does not use that access to
          offer personal listening or viewing of private practice content. No
          online service can promise that infrastructure-level access is
          impossible.
        </p>
        <p>
          Owner tools used to run Halo can show account details such as
          username, email, account dates, completed session counts, professional
          verification requests, and user reports. They do not include
          recordings, transcripts, or personal reflections.
        </p>
        <p>However, no online service can guarantee absolute security.</p>
        <p>
          Registered account information and practice history are generally
          retained while an account remains active, unless deleted by the user.
          Guest accounts and associated practice data become eligible for
          scheduled cleanup after 24 hours. Deleted information may remain in
          backups or third-party provider systems, subject to applicable
          retention arrangements.
        </p>
        <p>
          Halo primarily serves users in the United States. Our primary database
          is hosted in Canada. Our technology providers may also process
          information in the United States and other countries.
        </p>
      </LegalSection>

      <LegalSection title="10. Your privacy choices">
        <p>
          You can delete individual practice sessions or delete your account
          through Halo.
        </p>
        <p>Guest users can also delete their guest practice data.</p>
        <p>
          Information may remain temporarily in backups, service-provider
          systems, or records maintained for legitimate security or applicable
          legal purposes.
        </p>
        <p>
          Users and parents may contact us to request access to, correction of,
          or deletion of personal information, subject to appropriate identity
          verification and applicable requirements.
        </p>
      </LegalSection>

      <LegalSection title="11. Changes to this policy">
        <p>
          We may update this Privacy Policy as Halo develops. The effective date
          will reflect the latest version, and we will provide appropriate
          notice of material changes.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="12. Contact">
        <p>
          For privacy questions, parental concerns, or requests concerning your
          information, please contact:
        </p>
        <p>
          Zainab Alam, Founder of Halo
          <br />
          zainab.r.alam@gmail.com
          <br />
          https://halo-speak.com
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
