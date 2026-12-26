import type {Task} from '../../../core/model'
const tasks:Record<Task,string[]>={
 clients:['Compare your clients','IT lead','One TLS session covers one client and one server.','Check browser support and repeat the authorised test from your main environments.','Differences and clients requiring follow-up are recorded.'],
 issuer:['Ask the certificate issuer','Certificate owner','The certificate has a traditional signature. Key exchange is evaluated separately.','Ask when the issuer and your clients will support post-quantum signatures ahead of the next planned renewal.','Support and a review date are recorded.'],
 owner:['Assign an owner','Business manager','The service needs a decision maker.','Agree on which role owns the service.','The owner has accepted and booked a follow-up.'],
 lifetime:['Confirm the protection period','Information owner','Information can remain sensitive after a contract ends.','State how long one type of information must stay private.','The duration and the role that confirmed it are on record.'],
 map:['Map the data flow','Service owner','A forgotten copy may remain in an archive.','Mark transfer, signing and storage for a contract.','Each step has an owner or an open question.'],
 inventory:['Map one service','IT lead','A partial list makes it hard to define a test.','List systems, versions and sources. Flag missing observations.','Each dependency has a source or a date for a new check.'],
 supplier:['Ask your supplier','Procurement','You need evidence for the version you use.','Which versions and interfaces are covered, and when can we test our version?','You have a written answer, a test date and a contact for open questions.'],
 internal:['Ask the service owner','Service owner','You run this service in-house.','Which internal versions and dependencies are covered, and when can we test?','The owner has confirmed the scope and test date.'],
 pilot:['Plan a limited pilot','Test lead','Changes may affect older clients.','Pick a test group. Test the integration and document rollback.','You can demonstrate a successful test and rollback.'],
 verify:['Follow up on your answers','Service owner','A self-assessment needs supporting evidence.','Compare your answers with a recent check of the same service.','Each source has a date, check and recorded result.'],
 archive:['Ask your supplier','Information owner and procurement','Evidence is missing for the archive and legacy integration.','Confirm the ten-year period and map the archive. Ask when you can test both components.','Every part has an owner, evidence or a documented gap, and a review date.'],
 review:['Prepare a pilot','IT lead','Support may vary between versions and clients.','Compare claims with your version, choose a pilot group and plan rollback.','The affected clients, integration owner, test environment and acceptance criteria are known.'],
 repeat:['Repeat and compare','Service owner','A single observation only covers that occasion.','Repeat the same checks and compare with the original report.','Each open question has a decision, an owner and a new date.']
}
export default tasks
