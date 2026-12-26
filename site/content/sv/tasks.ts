import type {Task} from '../../../core/model'
// Title, role, reason, action, acceptance criterion
const tasks: Record<Task,string[]>={
 clients:['Jämför era klienter','IT-ansvarig','En TLS-session visar vad en enda klient och server valde.','Kontrollera webbläsarstöd och upprepa den tillåtna mätningen från era viktigaste miljöer.','Ni har dokumenterat skillnader och vilka klienter som behöver följas upp.'],
 issuer:['Fråga certifikatutfärdaren','Certifikatansvarig','Certifikatet har en klassisk signatur. Nyckelutbytet är en separat kontroll.','Fråga när utfärdaren och era klienter kan hantera postkvantsignaturer inför nästa planerade förnyelse.','Ni har dokumenterat stödet och ett datum för uppföljning.'],
 owner:['Utse en ansvarig','Verksamhetschef','Tjänsten behöver en beslutsfattare.','Kom överens om vilken roll som äger tjänsten.','Rollen har accepterat uppdraget och bokat uppföljning.'],
 lifetime:['Bekräfta skyddstiden','Informationsägare','Uppgifter kan vara känsliga även när avtalet löpt ut.','Ange hur länge ett valt informationsslag ska vara hemligt.','Ni har dokumenterat tiden och vem som bekräftat den.'],
 map:['Rita informationsflödet','Systemägare','En osedd kopia kan bli kvar i arkivet.','Markera överföring, signering och lagring för ett avtal.','Alla delar har en ansvarig eller en öppen fråga.'],
 inventory:['Inventera en tjänst','IT-ansvarig','En ofullständig lista gör det svårt att avgränsa ett test.','Lista system, versioner och källor. Markera saknade mätningar.','Varje beroende har en källa eller ett datum för ny kontroll.'],
 supplier:['Fråga leverantören','Inköp','Ni behöver veta om just er version omfattas.','Vilka versioner och gränssnitt omfattas, och när kan vi prova med vår version?','Ni har ett skriftligt svar, ett testdatum och en kontakt för kvarstående frågor.'],
 internal:['Fråga systemansvarig','Systemägare','Ni sköter driften själva.','Vilka interna versioner och beroenden omfattas, och när kan vi prova?','Ansvarig har bekräftat omfattning och testdatum.'],
 pilot:['Planera en avgränsad pilot','Testledare','Ett byte kan påverka äldre klienter.','Välj en testgrupp. Prova integrationen och dokumentera återgång.','Ni kan visa godkänt resultat och att återgång fungerar.'],
 verify:['Följ upp era svar','Systemägare','En självskattning behöver följas upp med underlag.','Jämför svaren med en aktuell mätning av samma tjänst.','Ni har sparat datum, kontroll och resultat för varje källa.'],
 archive:['Fråga leverantören','Informationsägare och inköp','Både arkivet och den äldre integrationen saknar underlag.','Bekräfta tio års skyddstid och kartlägg arkivet. Fråga leverantören när båda delarna kan testas.','Varje del har en roll, en källa eller en dokumenterad lucka och ett uppföljningsdatum.'],
 review:['Förbered ett pilotprov','IT-ansvarig','Stödet kan variera mellan versioner och klienter.','Jämför uppgifterna med er version, utse pilotgrupp och planera återgång.','Ni känner till berörda klienter, integrationsägare, testmiljö och godkännandekrav.'],
 repeat:['Mät igen och jämför','Systemägare','En observation gäller bara det provade tillfället.','Upprepa samma kontroller och jämför med originalrapporten.','Varje öppen fråga har ett beslut, en ägare och ett nytt datum.']
}
export default tasks
