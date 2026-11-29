app_name = "pyaarepets"
app_title = "PyaarePets"
app_publisher = "PyaarePets"
app_description = "PyaarePets backend: two-sided pet-care platform (custom Frappe app)"
app_license = "TBD"  # see docs/13 task FND-004

# ERPNext is installed alongside this app on every site (D-006), but this app does not depend on
# ERPNext code yet, so it is not declared in required_apps.

before_install = "pyaarepets.install.before_install"
after_install = "pyaarepets.install.after_install"
after_migrate = "pyaarepets.install.after_migrate"

has_permission = {
	"PyaarePets Profile": "pyaarepets.permissions.profile_has_permission",
}

permission_query_conditions = {
	"PyaarePets Profile": "pyaarepets.permissions.profile_query_conditions",
}
