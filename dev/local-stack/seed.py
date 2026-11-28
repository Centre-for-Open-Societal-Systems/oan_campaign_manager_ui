# Test users and sample data for the local stack. Run once by backend-setup.sh inside a
# connected Frappe site (frappe.init + frappe.connect). Test data only: area codes start
# with XL, hosts are example.invalid, there are no phone numbers. Safe to run again.
import frappe
from frappe.utils import add_days, getdate, now_datetime

from oan_campaigns import areas
from oan_campaigns.areas import Unit
from oan_campaigns.setup import ensure_roles

PASSWORD = open("/run/local/user_password").read().strip()
USERS = {
	"manager@campaigns.example.invalid": ("Hana", "Tesfaye", ["Campaign Manager"]),
	"manager2@campaigns.example.invalid": ("Abebe", "Kebede", ["Campaign Manager"]),
	"approver@campaigns.example.invalid": ("Selam", "Bekele", ["Campaign Approver"]),
	"viewer@campaigns.example.invalid": ("Dawit", "Alemu", ["Campaign Viewer"]),
	"admin@campaigns.example.invalid": ("Meron", "Haile", ["System Manager", "Campaign Manager"]),
}

ensure_roles()
for email, (first, last, roles) in USERS.items():
	if not frappe.db.exists("User", email):
		frappe.get_doc(
			{
				"doctype": "User",
				"email": email,
				"first_name": first,
				"last_name": last,
				"send_welcome_email": 0,
				"new_password": PASSWORD,
			}
		).insert(ignore_permissions=True)
	user = frappe.get_doc("User", email)
	user.add_roles(*roles)

# Areas: two regions, four zones, eight woredas (fake XL codes, apart from the XT codes the backend tests use).
TREE = {
	"Region": [Unit("XL04", "Oromia", None, True), Unit("XL03", "Amhara", None, True)],
	"Zone": [
		Unit("XL0401", "West Shewa", "XL04", True),
		Unit("XL0402", "East Shewa", "XL04", True),
		Unit("XL0403", "Arsi", "XL04", True),
		Unit("XL0301", "North Gondar", "XL03", True),
	],
	"Woreda": [
		Unit("XL040101", "Bako Tibe", "XL0401", True),
		Unit("XL040102", "Ambo Zuria", "XL0401", True),
		Unit("XL040201", "Ada'a", "XL0402", True),
		Unit("XL040202", "Lume", "XL0402", True),
		Unit("XL040301", "Tiyo", "XL0403", True),
		Unit("XL030101", "Dabat", "XL0301", True),
		Unit("XL030102", "Debark", "XL0301", True),
		Unit("XL030103", "Wegera", "XL0301", True),
	],
}


class Source:
	def units(self, level):
		return list(TREE[level])


frappe.set_user("Administrator")
areas.sync(Source())

settings = frappe.get_single("OAN Campaigns Settings")
settings.bot_link = "https://bot.example.invalid/start"
settings.save(ignore_permissions=True)

if not frappe.db.exists("Campaign Sponsor", "ATI (test)"):
	frappe.get_doc({"doctype": "Campaign Sponsor", "sponsor_name": "ATI (test)"}).insert(ignore_permissions=True)

EN = "Join OAN AgriBot for updates from ATI and the Ministry of Agriculture: agronomy, weather alerts and news. {bot_link}"
AM = "ከATI እና ከግብርና ሚኒስቴር የሚወጡ መረጃዎችን ለማግኘት የOAN AgriBot ን ይቀላቀሉ፤ የግብርና፣ የአየር ሁኔታ ማስጠንቀቂያዎች እና ዜናዎች። {bot_link}"  # translation sheet, sample/invite_sms (validated)

# Templates: approved ones for the editor's saved texts, one waiting for approval.
for name, language, text, state in (
	("OAN AgriBot invitation (standard)", "English", EN, "approve"),
	("የOAN AgriBot ግብዣ (መደበኛ)", "Amharic", AM, "approve"),
	("Staff onboarding (standard)", "English", "Welcome to OAN AgriBot for staff. {bot_link}", "submit"),
):
	if frappe.db.exists("Campaign Template", name):
		continue
	frappe.set_user("manager@campaigns.example.invalid")
	doc = frappe.get_doc({"doctype": "Campaign Template", "template_name": name, "language": language, "text": text}).insert()
	doc.submit_for_approval()
	if state == "approve":
		frappe.set_user("approver@campaigns.example.invalid")
		doc.reload()
		doc.approve()

frappe.flags.in_test = True  # no estimate jobs: there is no people source in this stack
frappe.enqueue = lambda *a, **k: None


def campaign(name, zones=(), woredas=(), audience="Farmers", purpose="Invitation", to=None):
	if frappe.db.exists("OAN Campaign", {"campaign_name": name}):
		return frappe.get_doc("OAN Campaign", {"campaign_name": name})
	frappe.set_user("manager@campaigns.example.invalid")
	doc = frappe.get_doc(
		{
			"doctype": "OAN Campaign",
			"campaign_name": name,
			"purpose": purpose,
			"audience": audience,
			"sponsor": "ATI (test)",
			"bot_link": "https://bot.example.invalid/start",
			"message_en": EN,
			"message_am": AM,
			"max_parts": 2,
			"area_zones": [{"zone": z} for z in zones],
			"area_woredas": [{"woreda": w} for w in woredas],
		}
	).insert()
	if to in ("Submitted", "Approved", "Running", "Paused", "Completed"):
		doc.submit_for_approval()
	if to in ("Approved", "Running", "Paused", "Completed"):
		frappe.set_user("approver@campaigns.example.invalid")
		doc.reload()
		doc.approve()
	if to in ("Running", "Paused", "Completed"):
		frappe.set_user("Administrator")
		doc.mark_running()
	if to == "Paused":
		frappe.set_user("approver@campaigns.example.invalid")
		doc.pause()
	if to == "Completed":
		frappe.set_user("Administrator")
		doc.mark_completed()
	frappe.set_user("Administrator")
	doc.reload()
	return doc


def numbers(doc, per_woreda):
	"""Sample statistics, as the roll-up would write them."""
	today = getdate(now_datetime())
	for i, row in enumerate(frappe.get_all("Campaign Woreda", filters={"campaign": doc.name}, pluck="name")):
		t = per_woreda + i * 137
		values = {
			"targeted": t,
			"no_phone": t // 20,
			"skipped": t // 50,
			"queued": t - t // 20 - t // 50,
			"sent": (t - t // 20 - t // 50) * 95 // 100,
			"delivered": (t - t // 20 - t // 50) * 92 // 100,
			"failed": t // 40,
			"expired": t // 200,
			"linked": t // 5 if doc.purpose == "Invitation" else 0,
			"retried_messages": t // 30,
			"retry_attempts": t // 12,
			"state": "Sending" if i == 0 else "Waiting",
			"rolled_up_on": now_datetime(),
		}
		frappe.db.set_value("Campaign Woreda", row, values, update_modified=False)
		wr = frappe.get_doc("Campaign Woreda", row)
		wr.set("failures", [
			{"failure_code": "E101", "provider_status": "UNDELIV", "count": t // 60},
			{"failure_code": "E205", "provider_status": "REJECTD", "count": t // 150},
		])
		wr.flags.ignore_permissions = True
		wr.save()
	month = today.replace(day=1)
	for offset, share in ((0, 1.0), (1, 0.6)):
		m = add_days(month, -1).replace(day=1) if offset else month
		if not frappe.db.exists("Campaign Usage", {"campaign": doc.name, "month": m}):
			sent = int(per_woreda * 3 * share)
			frappe.get_doc(
				{"doctype": "Campaign Usage", "month": m, "sponsor": "ATI (test)", "campaign": doc.name,
				 "parts_sent": sent, "parts_delivered": sent * 96 // 100}
			).insert(ignore_permissions=True)


running = campaign("Farmer invitation, Oromia wave 1", zones=["XL0401"], woredas=["XL040201"], to="Running")
numbers(running, 1200)
paused = campaign("Fertiliser voucher announcement", zones=["XL0402"], purpose="Announcement", to="Paused")
numbers(paused, 800)
done = campaign("Harvest season reminder", zones=["XL0301"], purpose="Announcement", to="Completed")
numbers(done, 1500)
campaign("Farmer invitation, Amhara wave 1", zones=["XL0301"], to="Approved")
campaign("Participant invitation, Arsi", zones=["XL0403"], audience="Participants", to="Submitted")
campaign("Farmer invitation, Arsi wave 2", woredas=["XL040301"])
print("seed done")
