// The owner gets a note in a private repo: that a draft was saved, and where to read it until it
// is deleted. Not the draft itself, because an issue would outlive the promised date.
export function noteFor({ owner, delete_on }, page) {
  return {
    title: 'A visitor saved a draft',
    body: `Read it here: ${page}#${owner}\n\nIt is deleted on ${new Date(delete_on).toISOString().slice(0, 10)}. The address is secret: whoever has it can read the draft and delete it.`,
  };
}
