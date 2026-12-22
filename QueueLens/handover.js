// Fictional shift snapshots, kept separate from the original response-time data.
// Each ticket is shown at 14:45 SAST on the day of its handover.
export const snapshot = 14 * 60 + 45;

export function clock(minutes) {
  const two = (value) => String(value).padStart(2, "0");
  return two(Math.floor(minutes / 60)) + ":" + two(minutes % 60);
}

export function followUp(due, at = snapshot) {
  if (due == null) return { status: "unset", label: "No time set" };
  const left = due - at;
  if (left < 0) return { status: "overdue", label: Math.abs(left) + " min overdue" };
  if (left === 0) return { status: "soon", label: "Due now" };
  if (left <= 30) return { status: "soon", label: "Due in " + left + " min" };
  return { status: "later", label: "Scheduled" };
}

const cases = {
  Software: [
    {
      subject: "Outlook keeps closing",
      tried: "Restarted Outlook and tested safe mode. It stayed open with add-ins disabled.",
      message: "You can use webmail while I check which add-in is causing the crash.",
      next: "Enable one add-in at a time and confirm which one causes the crash.",
    },
    {
      subject: "Spreadsheet opens read-only",
      tried: "Opened a local copy for editing. The shared file still shows a lock.",
      message: "Your changes are saved in a local copy. I’m checking who has the shared file open.",
      next: "Confirm the lock with the file owner before merging the local edits.",
    },
    {
      subject: "PDF preview is blank",
      tried: "Opened the file in a browser. Only the desktop reader shows a blank page.",
      message: "The file is intact. You can read it in your browser for now.",
      next: "Repair the reader and retry the same PDF.",
    },
  ],
  Hardware: [
    {
      subject: "Second monitor has no signal",
      tried: "Reseated the cable and tested another monitor. Both work when connected directly to the laptop.",
      message: "You can use the laptop’s HDMI port while we check the dock.",
      next: "Try the spare dock at the service desk before ordering a replacement.",
    },
    {
      subject: "Printer leaves streaks",
      tried: "Cleaned the rollers and printed a test page. The same line appears on every sheet.",
      message: "I’ve redirected your print jobs to the upstairs printer.",
      next: "Test with a spare toner cartridge and check the drum.",
    },
    {
      subject: "Headset microphone is silent",
      tried: "Checked the input setting and tested a second USB port. The built-in microphone works.",
      message: "You can use the laptop microphone for your next call.",
      next: "Compare the headset with a spare on the same laptop.",
    },
  ],
  Access: [
    {
      subject: "Missing shared folder",
      tried: "Confirmed the user can sign in. The team folder is missing from their list of shared drives.",
      message: "I’ve sent your request to the folder owner for approval.",
      next: "Check for the owner’s decision and tell the user if approval is still pending.",
    },
    {
      subject: "Leave portal unavailable",
      tried: "Confirmed the staff portal loads. The leave form is missing from the employee menu.",
      message: "HR is checking your employee profile. Your leave request hasn’t been submitted yet.",
      next: "Confirm the profile update with HR and ask the user to reopen the portal.",
    },
    {
      subject: "Calendar is view-only",
      tried: "Checked the calendar on desktop and web. The user can read events but cannot add one.",
      message: "I’ve asked the calendar owner to confirm what access you need.",
      next: "Follow up with the calendar owner and confirm the agreed access level.",
    },
  ],
  Network: [
    {
      subject: "Meeting room Wi-Fi drops",
      tried: "Tested two laptops in the room. Both disconnected there but stayed online in the next room.",
      message: "The issue seems limited to the meeting room. A wired connection is available at the desk.",
      next: "Ask the network team for the access point status and relay their findings.",
    },
    {
      subject: "Desk connection is offline",
      tried: "Swapped the cable and tested a second laptop. Neither device connected at this desk.",
      message: "Wi-Fi is available while we check the wall socket.",
      next: "Confirm the desk number with facilities and check the repair schedule.",
    },
    {
      subject: "Video calls freeze",
      tried: "Compared a wired call with a wireless call. Only the wireless call froze.",
      message: "The wired connection worked in our test. Please use it for your next meeting.",
      next: "Check the wireless service report for the affected floor.",
    },
  ],
};

const owners = ["Lerato M.", "Daniel K.", "Zanele N.", "Aisha P.", "Sizwe D."];
const promises = [870, 900, 960, null, 885, 840, 915, 990, 880, null, 895];

export function handover({ ticket, category }) {
  const index = ticket - 1;
  const examples = cases[category];
  const item = examples[Math.floor(index / 4) % examples.length];
  const due = promises[index % promises.length];
  const time = due == null ? null : clock(due);
  return {
    ...item,
    ...followUp(due),
    time,
    owner: owners[index % owners.length],
    lastAt: clock(13 * 60 + ((index * 7) % 50)),
    message: item.message + (time ? " I’ll update you by " + time + "." : ""),
  };
}
