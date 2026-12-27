app_name = "pyaarepets"
app_title = "PyaarePets"
app_publisher = "PyaarePets"
app_description = "PyaarePets: pet-care platform (Pet Parents, Service Providers) built on Frappe"
app_email = "pyaarepetsweb@gmail.com"
app_license = "custom"  # all rights reserved until a licence is chosen (FND-004)

# Apps
# ------------------

# ERPNext's Issue and Issue Type back Help & support and listing reports (D-006, D-028).
required_apps = ["frappe/erpnext"]

# Each item in the list will be shown as an app in the apps page
# The logo is the web app's icon, copied into the build by Vite. The app opens Businesses, the one
# page every staff role can read; the PyaarePets sidebar then lists only what each role may open.
add_to_apps_screen = [
	{
		"name": app_name,
		"logo": "/assets/pyaarepets/frontend/favicon.svg",
		"title": app_title,
		"route": "/desk/pyaarepets/service-provider",
		"has_permission": "pyaarepets.permissions.has_app_permission",
	}
]

# The dock, the rail down the left of the desk, is a document rather than a hook. Author it in
# Manage Dock on a developer-mode site and press Export to App, and it is written to
# `pyaarepets/dock/pyaarepets/pyaarepets.json` for git to carry. An app that ships none has no
# rail: its sidebar gets a switcher in the header instead.
#
# A companion app, one that extends a host app rather than standing on its own, says so with
# `mount_on` on that same record, and its entries are appended to the host's rail. Mounting keeps
# the companion off the apps screen, so it takes precedence over any add_to_apps_screen above.

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
# app_include_css = "/assets/pyaarepets/css/pyaarepets.css"
# app_include_js = "/assets/pyaarepets/js/pyaarepets.js"

# include js, css files in header of web template
# web_include_css = "/assets/pyaarepets/css/pyaarepets.css"
# web_include_js = "/assets/pyaarepets/js/pyaarepets.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "pyaarepets/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_kanban_js = {"doctype" : "public/js/doctype_kanban.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "pyaarepets/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# automatically load and sync documents of this doctype from downstream apps
# importable_doctypes = [doctype_1]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "pyaarepets.utils.jinja_methods",
# 	"filters": "pyaarepets.utils.jinja_filters"
# }

# Installation
# ------------

before_install = "pyaarepets.install.before_install"
after_install = "pyaarepets.install.after_install"
after_migrate = "pyaarepets.install.after_migrate"

# Uninstallation
# ------------

# before_uninstall = "pyaarepets.uninstall.before_uninstall"
# after_uninstall = "pyaarepets.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "pyaarepets.utils.before_app_install"
# after_app_install = "pyaarepets.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "pyaarepets.utils.before_app_uninstall"
# after_app_uninstall = "pyaarepets.utils.after_app_uninstall"

# Build
# ------------------
# To hook into the build process

# after_build = "pyaarepets.build.after_build"

# To hook into the build process of other apps
# The list of apps being built is passed as an argument

# after_app_build = "pyaarepets.build.after_app_build"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "pyaarepets.notifications.get_notification_config"

# Awesome Bar
# -----------
# Extra search results: list of dicts with label, description, route, index.
# route: ["List", "ToDo"], "/desk/docs/some/page", or "https://example.com"
# awesomebar_search = ["pyaarepets.search.awesomebar_results"]

# Permissions
# -----------
# Permissions evaluated in scripted ways

# A Pet Parent can only see / edit their own Pet Parent record.
permission_query_conditions = {
	"Pet Parent": "pyaarepets.permissions.pet_parent_query_conditions",
	"Pet": "pyaarepets.permissions.pet_record_query_conditions",
	"Pet Health Record": "pyaarepets.permissions.pet_record_query_conditions",
	"Pet Reminder": "pyaarepets.permissions.pet_record_query_conditions",
	"Pet Passport Share": "pyaarepets.permissions.pet_record_query_conditions",
	"Service Provider": "pyaarepets.permissions.service_provider_query_conditions",
	"Service Enquiry": "pyaarepets.permissions.service_enquiry_query_conditions",
	"Chat": "pyaarepets.permissions.chat_query_conditions",
	"Chat Message": "pyaarepets.permissions.chat_message_query_conditions",
	"Push Subscription": "pyaarepets.permissions.push_subscription_query_conditions",
	"Issue": "pyaarepets.permissions.issue_query_conditions",
}

has_permission = {
	"Pet Parent": "pyaarepets.permissions.pet_parent_has_permission",
	"Pet": "pyaarepets.permissions.pet_record_has_permission",
	"Pet Health Record": "pyaarepets.permissions.pet_record_has_permission",
	"Pet Reminder": "pyaarepets.permissions.pet_record_has_permission",
	"Pet Passport Share": "pyaarepets.permissions.pet_record_has_permission",
	"Service Provider": "pyaarepets.permissions.service_provider_has_permission",
	"Service Enquiry": "pyaarepets.permissions.service_enquiry_has_permission",
	"Chat": "pyaarepets.permissions.chat_has_permission",
	"Chat Message": "pyaarepets.permissions.chat_message_has_permission",
	"Push Subscription": "pyaarepets.permissions.push_subscription_has_permission",
	"Issue": "pyaarepets.permissions.issue_has_permission",
	"Dashboard": "pyaarepets.permissions.admin_dashboard_has_permission",
	"Number Card": "pyaarepets.permissions.admin_dashboard_has_permission",
	"Dashboard Chart": "pyaarepets.permissions.admin_dashboard_has_permission",
}

# Document Events
# ---------------
# Hook on document methods and events

# doc_events = {
# 	"*": {
# 		"on_update": "method",
# 		"on_cancel": "method",
# 		"on_trash": "method"
# 	}
# }

doc_events = {
	"File": {
		"before_insert": "pyaarepets.services.pet_photos.validate_pet_photo",
		"on_trash": "pyaarepets.services.pet_photos.reassign_profile_photo",
	},
	"User": {
		"on_trash": "pyaarepets.services.accounts.delete_pet_parent",
	},
	"Personal Data Deletion Request": {
		"on_change": "pyaarepets.services.accounts.complete_deletion",
	},
	"Issue": {
		"after_insert": "pyaarepets.services.support.notify_raiser",
		"on_update": "pyaarepets.services.support.notify_raiser",
	},
}

# Scheduled Tasks
# ---------------

# scheduler_events = {
# 	"all": [
# 		"pyaarepets.tasks.all"
# 	],
# 	"daily": [
# 		"pyaarepets.tasks.daily"
# 	],
# 	"hourly": [
# 		"pyaarepets.tasks.hourly"
# 	],
# 	"weekly": [
# 		"pyaarepets.tasks.weekly"
# 	],
# 	"monthly": [
# 		"pyaarepets.tasks.monthly"
# 	],
# }

scheduler_events = {
	"daily": [
		"pyaarepets.services.reminders.send_due_reminders",
		"pyaarepets.services.documents.expire_documents",
		"pyaarepets.services.documents.remind_expiring_documents",
	],
}

# Testing
# -------

# before_tests = "pyaarepets.install.before_tests"

# Extend DocType Class
# ------------------------------
#
# Specify custom mixins to extend the standard doctype controller.
# extend_doctype_class = {
# 	"Task": "pyaarepets.custom.task.CustomTaskMixin"
# }

# Overriding Methods
# ------------------------------
#
override_whitelisted_methods = {
	"frappe.integrations.oauth2_logins.login_via_google": "pyaarepets.api.auth.login_via_google"
}
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "pyaarepets.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["pyaarepets.utils.before_request"]
# after_request = ["pyaarepets.utils.after_request"]

# Job Events
# ----------
# before_job = ["pyaarepets.utils.before_job"]
# after_job = ["pyaarepets.utils.after_job"]

# User Data Protection
# --------------------

# Redacted by Frappe's Personal Data Deletion Request ("Delete Data" in Desk). Pet Parent data is
# deleted outright when the request completes (services/accounts.py complete_deletion).
user_data_fields = [
	{
		"doctype": "Service Provider",
		"filter_by": "user",
		"redact_fields": ["phone", "email", "address", "pincode", "description"],
	},
]

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"pyaarepets.auth.validate"
# ]

# on_social_login = "pyaarepets.auth.on_social_login"

# Automatically update python controller files with type annotations for this app.
export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

# Translation
# ------------
# List of apps whose translatable strings should be excluded from this app's translations.
# ignore_translatable_strings_from = []

# PyaarePets React app (frontend/, generated with Doppio `bench add-spa`), served by Frappe at
# the site's main URLs. Frappe's Desk stays at /app. See docs/04_SYSTEM_ARCHITECTURE.md.
website_route_rules = [
	{"from_route": "/frontend/<path:app_path>", "to_route": "frontend"},
	{"from_route": "/sign-in", "to_route": "frontend"},
	{"from_route": "/signup", "to_route": "frontend"},
	{"from_route": "/forgot-password", "to_route": "frontend"},
	{"from_route": "/update-password", "to_route": "frontend"},
	{"from_route": "/my-profile", "to_route": "frontend"},
	{"from_route": "/terms", "to_route": "frontend"},
	{"from_route": "/privacy", "to_route": "frontend"},
	{"from_route": "/home", "to_route": "frontend"},
	{"from_route": "/pets/<path:app_path>", "to_route": "frontend"},
	{"from_route": "/pets", "to_route": "frontend"},
	{"from_route": "/reminders", "to_route": "frontend"},
	{"from_route": "/care/<path:app_path>", "to_route": "frontend"},
	{"from_route": "/care", "to_route": "frontend"},
	{"from_route": "/enquiries", "to_route": "frontend"},
	{"from_route": "/chats/<path:app_path>", "to_route": "frontend"},
	{"from_route": "/chats", "to_route": "frontend"},
	{"from_route": "/notifications", "to_route": "frontend"},
	{"from_route": "/help/<path:app_path>", "to_route": "frontend"},
	{"from_route": "/help", "to_route": "frontend"},
	{"from_route": "/account", "to_route": "frontend"},
	{"from_route": "/passport/<path:app_path>", "to_route": "frontend"},
	{"from_route": "/business/<path:app_path>", "to_route": "frontend"},
	{"from_route": "/business", "to_route": "frontend"},
]

# "/" shows the React home page.
website_user_home_page = "frontend"
