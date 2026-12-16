import type { PortfolioSchemaV1 } from "../../lib/schema/portfolio";
import type { InquiryFormState } from "../../lib/api/inquiry-service";
import { DEFAULT_APP_HOST } from "../../lib/routing/host";

export interface InquiryFormProps {
  profile: PortfolioSchemaV1;
  appHost?: string;
  portfolioId?: string;
  portfolioSlug?: string;
  state?: InquiryFormState;
  idPrefix?: string;
}

function inquiryActionUrl(appHost: string): string {
  const raw = appHost.trim().replace(/\/+$/, "") || DEFAULT_APP_HOST;
  const authority = raw.replace(/^https?:\/\//i, "").split("/")[0] || DEFAULT_APP_HOST;
  const hostname = authority.replace(/:\d+$/, "").toLowerCase();
  const local =
    hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1";
  return `${local ? "http" : "https"}://${authority}/api/inquiries`;
}

function retryLabel(seconds?: number): string | null {
  if (!seconds || seconds <= 0) return null;
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

export function InquiryForm({
  profile,
  appHost = DEFAULT_APP_HOST,
  portfolioId = "",
  portfolioSlug = "",
  state = { status: "idle" },
  idPrefix = "inquiry",
}: InquiryFormProps) {
  const config = profile.inquiry;
  if (!config?.enabled) return null;

  const topics = (config.topics ?? []).map((topic) => topic.trim()).filter(Boolean);
  const allowPhone = config.allowPhone === true;
  const allowOrganisation = config.allowOrganisation === true;
  const values = state.values ?? {};
  const action = inquiryActionUrl(appHost);
  const formError =
    state.status === "error" && (!state.field || state.field === "form")
      ? state.message ?? "Please check the form and try again."
      : null;
  const fieldError = (field: string): string | null =>
    state.status === "error" && state.field === field
      ? state.message ?? "Please check this field."
      : null;

  if (state.status === "success") {
    return (
      <div class="m-inquiry m-inquiry-success" data-inquiry-success role="status">
        <h3 class="m-inquiry-success__title">Message sent</h3>
        {state.reference && (
          <p class="m-inquiry-success__ref">
            Reference code: <strong class="font-mono">{state.reference}</strong>
          </p>
        )}
        <p class="m-inquiry-success__copy">
          {config.successMessage?.trim() ||
            `Your message is saved for ${profile.identity.fullName}. They can read it in their private dashboard.`}
        </p>
        <p class="m-inquiry-success__next">
          What happens next: your message is stored for ${profile.identity.fullName} with the contact details you supplied. No automatic email receipt is sent.
        </p>
      </div>
    );
  }

  const nameError = fieldError("name");
  const emailError = fieldError("email");
  const messageError = fieldError("message");
  const organisationError = fieldError("organisation");
  const phoneError = fieldError("phone");
  const topicError = fieldError("topic");
  const consentError = fieldError("consent");
  const retry = state.status === "rate_limited" ? retryLabel(state.retryAfterSeconds) : null;

  const errId = (field: string) => `${idPrefix}-${field}-error`;
  const helperId = (field: string) => `${idPrefix}-${field}-help`;
  const describedBy = (field: string, error: string | null, helper?: string) =>
    [error ? errId(field) : null, helper ? helperId(field) : null].filter(Boolean).join(" ") || undefined;
  const fieldErrorNode = (field: string, message: string | null) => (
    <p
      id={errId(field)}
      data-inquiry-error-for={field}
      class="m-inquiry-error"
      role="alert"
      hidden={!message}
    >
      {message ?? ""}
    </p>
  );

  return (
    <form
      class="m-inquiry"
      data-inquiry-form
      method="post"
      action={action}
      accept-charset="UTF-8"
      aria-label={config.heading?.trim() || `Send a message to ${profile.identity.fullName}`}
    >
      {state.status === "rate_limited" && (
        <div class="m-inquiry-notice m-inquiry-notice--error" role="alert">
          <strong>Too many messages. Try again later.</strong>
          {retry && <span> Try again in {retry}.</span>}
        </div>
      )}
      {formError && (
        <div class="m-inquiry-notice m-inquiry-notice--error" role="alert">
          {formError}
        </div>
      )}

      <input type="hidden" name="portfolioId" value={portfolioId} />
      <input type="hidden" name="portfolioSlug" value={portfolioSlug} />
      <input type="hidden" name="startedAt" value={String(Date.now())} />
      <div class="m-inquiry-hp" aria-hidden="true">
        <label for={`${idPrefix}-website`}>Website</label>
        <input
          id={`${idPrefix}-website`}
          type="text"
          name="website"
          tabindex={-1}
          autocomplete="off"
        />
      </div>

      <div class="m-inquiry-grid">
        <div class="m-inquiry-field">
          <label for={`${idPrefix}-name`}>
            Name <span class="m-inquiry-req" aria-hidden="true">*</span>
          </label>
          <input
            id={`${idPrefix}-name`}
            name="name"
            type="text"
            required
            minlength={2}
            maxlength={80}
            autocomplete="name"
            value={values.name ?? ""}
            aria-invalid={nameError ? "true" : undefined}
            aria-describedby={describedBy("name", nameError, "name")}
          />
          <p id={helperId("name")} class="m-inquiry-help">2–80 characters.</p>
          {fieldErrorNode("name", nameError)}
        </div>

        <div class="m-inquiry-field">
          <label for={`${idPrefix}-email`}>
            Email <span class="m-inquiry-req" aria-hidden="true">*</span>
          </label>
          <input
            id={`${idPrefix}-email`}
            name="email"
            type="email"
            required
            maxlength={254}
            autocomplete="email"
            value={values.email ?? ""}
            aria-invalid={emailError ? "true" : undefined}
            aria-describedby={describedBy("email", emailError)}
          />
          {fieldErrorNode("email", emailError)}
        </div>

        {allowOrganisation && (
          <div class="m-inquiry-field">
            <label for={`${idPrefix}-organisation`}>Organisation (optional)</label>
            <input
              id={`${idPrefix}-organisation`}
              name="organisation"
              type="text"
              maxlength={120}
              autocomplete="organization"
              value={values.organisation ?? ""}
              aria-invalid={organisationError ? "true" : undefined}
              aria-describedby={describedBy("organisation", organisationError)}
            />
            {fieldErrorNode("organisation", organisationError)}
          </div>
        )}

        {allowPhone && (
          <div class="m-inquiry-field">
            <label for={`${idPrefix}-phone`}>Phone (optional)</label>
            <input
              id={`${idPrefix}-phone`}
              name="phone"
              type="tel"
              maxlength={30}
              autocomplete="tel"
              placeholder="+447700900000"
              value={values.phone ?? ""}
              aria-invalid={phoneError ? "true" : undefined}
              aria-describedby={describedBy("phone", phoneError, "phone")}
            />
            <p id={helperId("phone")} class="m-inquiry-help">International format, e.g. +447700900000.</p>
            {fieldErrorNode("phone", phoneError)}
          </div>
        )}

        {topics.length > 0 && (
          <div class="m-inquiry-field m-inquiry-field--wide">
            <label for={`${idPrefix}-topic`}>Topic (optional)</label>
            <select
              id={`${idPrefix}-topic`}
              name="topic"
              value={values.topic ?? ""}
              aria-invalid={topicError ? "true" : undefined}
              aria-describedby={describedBy("topic", topicError)}
            >
              <option value="">Choose a topic</option>
              {topics.map((topic) => (
                <option key={topic} value={topic} selected={(values.topic ?? "") === topic}>{topic}</option>
              ))}
            </select>
            {fieldErrorNode("topic", topicError)}
          </div>
        )}

        <div class="m-inquiry-field m-inquiry-field--wide">
          <label for={`${idPrefix}-message`}>
            Message <span class="m-inquiry-req" aria-hidden="true">*</span>
          </label>
          <textarea
            id={`${idPrefix}-message`}
            name="message"
            rows={5}
            required
            minlength={10}
            maxlength={2000}
            value={values.message ?? ""}
            aria-invalid={messageError ? "true" : undefined}
            aria-describedby={describedBy("message", messageError, "message")}
          />
          <p id={helperId("message")} class="m-inquiry-help">10–2000 characters.</p>
          {fieldErrorNode("message", messageError)}
        </div>
      </div>

      <div class="m-inquiry-consent">
        <input
          id={`${idPrefix}-consent`}
          name="consent"
          type="checkbox"
          value="yes"
          required
          aria-invalid={consentError ? "true" : undefined}
          aria-describedby={describedBy("consent", consentError)}
        />
        <label for={`${idPrefix}-consent`}>
          I consent to this message being stored so {profile.identity.fullName} can read and respond to it.
          <span class="m-inquiry-req" aria-hidden="true"> *</span>
        </label>
      </div>
      {fieldErrorNode("consent", consentError)}

      <p class="m-inquiry-privacy">
        Your details are shared only with {profile.identity.fullName} in their private dashboard.
      </p>

      <button type="submit" class="m-inquiry-submit" data-inquiry-submit>
        <span data-inquiry-submit-label>Send message</span>
      </button>
    </form>
  );
}

export default InquiryForm;
