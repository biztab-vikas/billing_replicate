export function ReviewFields() {
  return <><label className="field-label">Decision<select name="decision"><option>Approve</option><option>Request changes</option><option>Reject</option></select></label><label className="field-label">Decision notes<textarea name="note" rows={4} placeholder="Add context for the contributor" required/></label></>;
}
