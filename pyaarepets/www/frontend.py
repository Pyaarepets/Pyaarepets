import frappe
from frappe import _
from frappe.utils import get_system_timezone

from pyaarepets.services import push

no_cache = 1


def get_context():
	csrf_token = frappe.sessions.get_csrf_token()
	context = frappe._dict()
	context.boot = get_boot()
	context.boot.csrf_token = csrf_token
	return context


@frappe.whitelist(methods=["POST"], allow_guest=True)  # nosemgrep: guest-whitelisted-method
def get_context_for_dev():
	"""Boot data for the Vite dev server. Reviewed (D-013): refuses unless developer_mode is on."""
	if not frappe.conf.developer_mode:
		frappe.throw(_("This method is only meant for developer mode"))
	return get_boot()


def get_boot():
	return frappe._dict(
		{
			"frappe_version": frappe.__version__,
			"site_name": frappe.local.site,
			"read_only_mode": frappe.flags.read_only,
			"system_timezone": get_system_timezone(),
			"push_key": push.public_key(),  # public VAPID key: browsers need it to subscribe to alerts
		}
	)
