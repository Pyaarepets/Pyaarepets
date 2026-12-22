import frappe

from pyaarepets.services import push

no_cache = 1


def get_context():
	frappe.sessions.get_csrf_token()  # creates the token that the page's script reads
	return frappe._dict(boot=get_boot())


def get_boot():
	return frappe._dict(
		site_name=frappe.local.site,
		push_key=push.public_key(),  # public VAPID key: browsers need it to subscribe to alerts
	)
