import type { Metadata } from "next";
import {
  LegalDocument,
  LegalSection,
} from "@/components/legal/LegalDocument";

export const metadata: Metadata = {
  title: "Terms of Service | Halo",
};

export default function TermsPage() {
  return (
    <LegalDocument title="Terms of Service" effectiveDate="December 31, 2026">
      <LegalSection title="1. Welcome to Halo">
        <p>
          Halo is a free platform designed to help people strengthen their
          communication skills, develop confidence, and become more comfortable
          expressing themselves.
        </p>
        <p>By accessing or using Halo, you agree to these Terms of Service.</p>
      </LegalSection>

      <LegalSection title="2. Eligibility">
        <p>You must be at least 13 years old to use Halo&apos;s practice features.</p>
        <p>
          If you are under 18, you must receive permission from your parent or
          legal guardian. Halo asks for a parent or guardian email and sends a
          permission link. Practice stays locked until that link is used.
        </p>
        <p>You agree to provide accurate eligibility and account information.</p>
        <p>
          Professional accounts are restricted to adults aged 18 and older and
          require verification before accessing professional connection and
          recommendation features.
        </p>
        <p>
          Additional eligibility requirements may apply depending on your
          location.
        </p>
      </LegalSection>

      <LegalSection title="3. Your account">
        <p>
          You are responsible for maintaining the security of your account and
          login information.
        </p>
        <p>
          You may not impersonate another person, access another user&apos;s
          account without permission, or falsely represent your professional
          qualifications.
        </p>
      </LegalSection>

      <LegalSection title="4. Your content and recordings">
        <p>
          You retain ownership of your original recordings, written reflections,
          and other content you submit to Halo.
        </p>
        <p>
          By submitting content, you give Halo limited permission to store,
          reproduce, transcribe, and process that content as necessary to operate
          its services, generate feedback, and maintain platform safety.
        </p>
        <p>
          Halo does not provide administrator features for viewing or playing
          your private recordings, transcripts, or personal reflections.
          Halo&apos;s founder does not have a personal listening or viewing area
          for that content.
        </p>
        <p>
          Automated processing, secure storage, and backup operations may still
          handle your content to provide Halo. Infrastructure-level
          administrative access by Halo or its providers may remain technically
          possible. The Privacy Policy explains these limits.
        </p>
        <p>
          You should only submit content that you have permission to share and
          should avoid recording other people without their consent.
        </p>
      </LegalSection>

      <LegalSection title="5. AI-powered feedback">
        <p>
          Halo uses artificial intelligence to provide observational
          communication coaching, personalized suggestions, and speaking
          exercises.
        </p>
        <p>
          Halo sends raw audio to OpenAI to create a transcript. The intended
          default transcription model is gpt-transcribe. Feedback is a separate
          step. The intended default analysis model is gpt-6.2-sol. That model
          uses the transcript and available communication metrics, not the raw
          audio file.
        </p>
        <p>
          AI-generated feedback is not always accurate and should not be treated
          as an objective assessment of your abilities, personality, mental
          health, or personal worth.
        </p>
        <p>
          Halo&apos;s feedback is intended to support practice and reflection,
          rather than replace your own judgment.
        </p>
      </LegalSection>

      <LegalSection title="6. Mental health and well-being">
        <p>
          Halo is not a substitute for therapy, counseling, medical treatment, or
          professional mental health support.
        </p>
        <p>
          Halo does not diagnose mental health conditions and cannot provide
          emergency assistance.
        </p>
        <p>
          If you are experiencing an emergency or are concerned about your
          safety, contact a trusted adult, qualified professional, or local
          emergency services.
        </p>
        <p>Halo does not actively monitor users&apos; recordings for emergencies.</p>
      </LegalSection>

      <LegalSection title="7. Acceptable use">
        <p>You agree not to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Harass, threaten, bully, exploit, or harm others.</li>
          <li>Upload unlawful or abusive content.</li>
          <li>Violate another person&apos;s privacy.</li>
          <li>Attempt to bypass eligibility or security protections.</li>
          <li>Gain unauthorized access to accounts or recordings.</li>
          <li>Misrepresent your identity or professional qualifications.</li>
          <li>Interfere with the operation or security of Halo.</li>
        </ul>
      </LegalSection>

      <LegalSection title="8. Professional connections">
        <p>
          Verified professionals may connect with consenting users and recommend
          guided exercises.
        </p>
        <p>
          Professional verification does not constitute an endorsement, guarantee
          of qualifications, or establishment of a healthcare relationship
          through Halo.
        </p>
        <p>
          Connecting with a professional does not automatically grant that
          professional access to your private practice data.
        </p>
      </LegalSection>

      <LegalSection title="9. Changes and availability">
        <p>Halo is provided free of charge.</p>
        <p>
          We may update, modify, temporarily suspend, or discontinue features as
          the platform develops.
        </p>
        <p>We cannot guarantee uninterrupted access or error-free operation.</p>
      </LegalSection>

      <LegalSection title="10. Account suspension and termination">
        <p>
          You may stop using Halo or request deletion of your account at any
          time.
        </p>
        <p>
          Halo may restrict or suspend accounts when necessary to address
          violations of these Terms, protect users, or maintain platform
          security.
        </p>
        <p>
          Information associated with account deletion is handled as described in
          our Privacy Policy.
        </p>
      </LegalSection>

      <LegalSection title="11. Privacy">
        <p>
          Our Privacy Policy describes how we collect, process, store, and
          protect personal information, including the limits on access to
          private recordings, transcripts, and personal reflections.
        </p>
        <p>
          By using Halo, you acknowledge that providing its features requires
          processing certain information, including recordings, transcripts, and
          AI-generated feedback.
        </p>
      </LegalSection>

      <LegalSection title="12. Changes to these Terms">
        <p>
          We may revise these Terms as Halo develops. We will provide appropriate
          notice of material changes.
        </p>
      </LegalSection>

      <LegalSection title="13. Contact">
        <p>For questions, feedback, or concerns about these Terms, please contact:</p>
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
