import { validity, type Profile, type Advanced } from "../core/details";
import type { Report } from "../core/model";
import { local, type Lang } from "./shared";

export function advancedEvidence(lang: Lang, r: Report) {
  const t = local(lang),
    a = r.client.advanced,
    chain = r.client.chain;
  if (!a || !chain?.length) return;
  const size = (n: number) =>
    new Intl.NumberFormat(lang === "sv" ? "sv-SE" : "en-GB").format(n) + " B";
  const state = (b: boolean) => (b ? t("Ja", "Yes") : t("Nej", "No"));
  const labels: Record<Profile["id"], string> = {
    default: t("Standardklient", "Default client"),
    X25519MLKEM768: "X25519MLKEM768",
    SecP256r1MLKEM768: "SecP256r1MLKEM768",
    SecP384r1MLKEM1024: "SecP384r1MLKEM1024",
    classic13: t("Klassisk TLS 1.3", "Traditional TLS 1.3"),
    classic12: "TLS 1.2",
  };
  const status: Record<Profile["status"], string> = {
    ok: t("Fungerade", "Connected"),
    alert: t("TLS-larm", "TLS alert"),
    certificate: t("Certifikatfel", "Certificate error"),
    timeout: t("Tidsgräns", "Timeout"),
    failed: t("Avbruten", "Failed"),
    skipped: t("Ej testad", "Not tested"),
  };
  const reason: Record<Profile["status"], string> = {
    ok: "",
    alert: t(
      "Servern avbröt med ett TLS-larm. Larmet säger inte säkert vilken inställning som var orsaken.",
      "The server returned a TLS alert. This alone does not identify which setting caused it.",
    ),
    timeout: t(
      "Ingen färdig förhandling inom tidsgränsen. Stödet är okänt.",
      "The handshake timed out. Support is unknown.",
    ),
    certificate: t(
      "Klienten kunde inte verifiera certifikatet för denna profil.",
      "The client could not verify the certificate for this profile.",
    ),
    failed: t(
      "Anslutningen avbröts innan en session kunde bekräftas.",
      "The connection ended before a session could be confirmed.",
    ),
    skipped: t(
      "Det fanns inte tid för ännu en anslutning.",
      "There was insufficient time to start another connection.",
    ),
  };
  const profiles = a.profiles.map((p) => ({
    ...p,
    label: labels[p.id],
    outcome: status[p.status],
    reason: reason[p.status],
    traffic: p.status === "skipped" ? "—" : size(p.sent + p.received),
    up: size(p.sent),
    down: size(p.received),
    time: p.status === "skipped" ? "—" : p.ms + " ms",
    cert:
      p.certificate === "same"
        ? t("Samma", "Same")
        : p.certificate === "different"
          ? t("Annat", "Different")
          : "—",
    retryText: state(p.retry),
    selected:
      p.status === "ok"
        ? [
            p.protocol === labels[p.id] ? "" : p.protocol,
            p.group === labels[p.id] ? "" : p.group,
            p.alpn === "h2"
              ? "HTTP/2"
              : p.alpn === "http/1.1"
                ? "HTTP/1.1"
                : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : "—",
  }));
  // A group negotiated by the default client is confirmed even if its dedicated check times out.
  const hybrid = new Set(
    profiles
      .filter((p) => p.status === "ok" && p.group.includes("MLKEM"))
      .map((p) => p.group),
  ).size;
  const attempted = profiles.filter((p) => p.status !== "skipped").length;
  const success = profiles.filter((p) => p.status === "ok").length;
  const summary =
    hybrid +
    t(" av 3 hybridgrupper bekräftade", " of 3 hybrid groups confirmed");
  const overview = t(
    "Tre profiler provar var sin hybridgrupp i TLS 1.3. Standardklientens val visas överst i rapporten.",
    "Three profiles each test one hybrid group in TLS 1.3. The default client’s result appears at the top of the report.",
  );
  const note = t(
    "Samma IP-adress och port 443. Inga HTTP-anrop. Tiden gäller TCP och TLS, utan DNS. En avbruten anslutning räcker inte för att utesluta stöd.",
    "Same IP address and port 443. No HTTP requests. Times include TCP and TLS, excluding DNS. An unsuccessful connection does not rule out support.",
  );
  const timeNote = t(
    "Byte räknas vid TLS-förhandlingen, utan IP- och TCP-huvuden. Varje profil mäts högst en gång.",
    "Bytes are counted during the TLS handshake, excluding IP and TCP headers. Each profile is measured at most once.",
  );
  const ocsp: Record<Advanced["ocsp"], string> = {
    absent: t("Inget bifogat svar", "No stapled response"),
    good: t("Signerad status · Good", "Signed status · Good"),
    revoked: t("Signerad status · Revoked", "Signed status · Revoked"),
    unknown: t("Okänd status", "Unknown status"),
    invalid: t("Kunde inte verifieras", "Could not verify"),
    stale: t("Inaktuell status", "Stale response"),
  };
  const checks: [string, string][] = [
    [
      t("Matchning av värdnamn", "Hostname match"),
      a.nameMatch === "exact"
        ? t("Exakt DNS-namn", "Exact DNS name")
        : a.nameMatch === "wildcard"
          ? t("Jokertecken", "Wildcard")
          : t("Verifierad av klienten", "Verified by client"),
    ],
    [
      t("Ordning i kedjan", "Certificate order"),
      a.ordered
        ? t("Följer verifierad sökväg", "Matches verified path")
        : t("Avvikande ordning", "Different order"),
    ],
    [t("Saknade mellancertifikat", "Missing intermediates"), String(a.missing)],
    [t("Rotcertifikat skickat", "Trust anchor sent"), state(a.anchorSent)],
    [
      t("Extra eller dubblerade", "Extra or duplicate certificates"),
      String(a.extra),
    ],
    [
      t("Certifikat totalt (DER)", "Certificate data (DER)"),
      size(a.certificateBytes),
    ],
    ["OCSP stapling", ocsp[a.ocsp]],
  ];
  const members = chain.slice(0, Math.max(1, chain.length - 1));
  const exp = members.reduce((first, c) =>
    Date.parse(c.notAfter) < Date.parse(first.notAfter) ? c : first,
  );
  const index = members.indexOf(exp);
  const earliest =
    (index === 0
      ? t("Servercertifikat", "Server certificate")
      : t("Mellancertifikat ", "Intermediate ") + index) +
    " · " +
    exp.notAfter.slice(0, 10);
  const days = validity(exp, r.measuredAt).days;
  checks.push([
    t("Går ut först", "First expiry"),
    earliest + " · " + days + t(" dagar", " days"),
  ]);
  const advice: string[] = [];
  if (a.ocsp === "revoked")
    advice.push(
      t(
        "Det bifogade OCSP-svaret anger att certifikatet är spärrat. Kontrollera status med utfärdaren omedelbart.",
        "The stapled OCSP response reports revocation. Check with the issuer immediately.",
      ),
    );
  if (a.ocsp === "invalid" || a.ocsp === "stale")
    advice.push(
      t(
        "Kontrollera hur servern hämtar och uppdaterar OCSP-svaret.",
        "Review how the server retrieves and refreshes the OCSP response.",
      ),
    );
  if (days <= 30)
    advice.push(
      t(
        "Planera förnyelse av det certifikat som går ut först.",
        "Arrange renewal for the first certificate to expire.",
      ),
    );
  if (a.extra || a.anchorSent)
    advice.push(
      t(
        "Se över om servern kan skicka en kortare kedja utan rotcertifikat och dubbletter.",
        "Check whether the server can send a shorter chain without a trust anchor or duplicates.",
      ),
    );
  if (a.missing || !a.ordered)
    advice.push(
      t(
        "Kontrollera att rätt mellancertifikat skickas i ordning. Vissa klienter kan sakna dem lokalt.",
        "Check that the server sends the required intermediates in order. Other clients might lack local copies.",
      ),
    );
  if (!hybrid)
    advice.push(
      t(
        "Inget hybridutbyte kunde bekräftas. Kontrollera TLS-inställningarna där anslutningen avslutas och gör om testet.",
        "No hybrid exchange was confirmed. Review the TLS configuration at the endpoint and retest.",
      ),
    );
  if (hybrid && !profiles[0].group.includes("MLKEM"))
    advice.push(
      t(
        "En separat profil valde en hybridgrupp. Kontrollera vilka grupper servern prioriterar när klienten erbjuder flera.",
        "A dedicated profile negotiated a hybrid group. Check the server preference when several groups are offered.",
      ),
    );
  if (profiles.some((p) => p.certificate === "different"))
    advice.push(
      t(
        "Servern skickade olika certifikat till profilerna. Kontrollera att alla förnyas i tid.",
        "The server sent different certificates across profiles. Verify that renewal covers them all.",
      ),
    );
  const caveat = t(
    "Giltighetstiden jämförs för server- och mellancertifikat. OCSP gäller enbart det bifogade svaret för servercertifikatet. Inga externa statuskällor kontaktas.",
    "Expiry compares the leaf and intermediates. OCSP covers only the stapled response for the server certificate. No external status services are contacted.",
  );
  return {
    profiles,
    summary,
    attempted,
    success,
    hybrid,
    overview,
    note,
    timeNote,
    checks,
    advice,
    caveat,
    ocsp: ocsp[a.ocsp],
  };
}
