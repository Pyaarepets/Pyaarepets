// Copyright (c) 2026, PyaarePets and contributors
// For license information, please see license.txt

// Verification decisions (AD-04/05). The server enforces who may decide and from which status
// (ServiceProvider.record_decision); these buttons only offer the valid choices.
const DECISIONS = {
	Submitted: ["start_review", "approve", "more_info", "reject"],
	"Under Review": ["approve", "more_info", "reject"],
	Approved: ["suspend"],
	Suspended: ["reinstate"],
};
const LABELS = {
	start_review: __("Start Review"),
	approve: __("Approve"),
	more_info: __("Request More Information"),
	reject: __("Reject"),
	suspend: __("Suspend"),
	reinstate: __("Reinstate"),
};
const REASON_CODES = [
	"DOCUMENT_EXPIRED",
	"MISSING_DOCUMENT",
	"ILLEGIBLE_DOCUMENT",
	"ADDRESS_MISMATCH",
	"IDENTITY_MISMATCH",
	"REGISTRATION_INVALID",
	"REPEATED_COMPLAINTS",
];

frappe.ui.form.on("Service Provider", {
	refresh(frm) {
		const canDecide =
			frappe.user.has_role("Verifier") || frappe.user.has_role("System Manager");
		if (frm.is_new() || !canDecide) return;
		for (const decision of DECISIONS[frm.doc.status] || []) {
			frm.add_custom_button(LABELS[decision], () => decide(frm, decision), __("Decision"));
		}
	},
});

function decide(frm, decision) {
	if (decision === "start_review") {
		frm.call("record_decision", { decision, note: "" }).then(() => frm.reload_doc());
		return;
	}
	const needsCode = ["more_info", "reject", "suspend"].includes(decision);
	const dialog = new frappe.ui.Dialog({
		title: LABELS[decision],
		fields: [
			needsCode && {
				fieldname: "reason_code",
				fieldtype: "Select",
				label: __("Reason Code"),
				options: REASON_CODES,
				reqd: 1,
			},
			{
				fieldname: "note",
				fieldtype: "Small Text",
				label:
					decision === "approve"
						? __("Verified Scope (shown on the badge)")
						: __("Explanation (shown to the provider)"),
				reqd: 1,
			},
		].filter(Boolean),
		primary_action_label: LABELS[decision],
		primary_action(values) {
			frm.call("record_decision", { decision, ...values }).then(() => {
				dialog.hide();
				frm.reload_doc();
			});
		},
	});
	dialog.show();
}
