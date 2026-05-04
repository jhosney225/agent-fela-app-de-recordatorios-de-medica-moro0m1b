
```javascript
import Anthropic from "@anthropic-ai/sdk";
import * as readline from "readline";

const client = new Anthropic();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer);
    });
  });
}

// Medication reminder storage
const medications = [];
const userHistory = [];

// Initialize conversation with Claude
const conversationHistory = [];

async function chat(userMessage) {
  conversationHistory.push({
    role: "user",
    content: userMessage,
  });

  const response = await client.messages.create({
    model: "claude-3-5-sonnet-20241022",
    max_tokens: 8096,
    system: `You are a helpful medication reminder assistant. You help users:
1. Add medications with dosage and schedule information
2. View their current medications
3. Get medication reminders based on time
4. Manage their medication list

When a user mentions adding a medication, extract:
- Medication name
- Dosage
- Time/frequency (e.g., "twice daily", "every 8 hours", "at 8am, 2pm, 8pm")

Format medication additions clearly and ask for confirmation.

Current medications in system: ${JSON.stringify(medications, null, 2)}

When user wants to see reminders, check current time and show which medications are due.
Current time: ${new Date().toLocaleTimeString()}

Be conversational and helpful. If the user asks about medication interactions or medical advice, remind them to consult their doctor.`,
    messages: conversationHistory,
  });

  const assistantMessage =
    response.content[0].type === "text" ? response.content[0].text : "";

  conversationHistory.push({
    role: "assistant",
    content: assistantMessage,
  });

  userHistory.push({
    timestamp: new Date().toISOString(),
    user: userMessage,
    assistant: assistantMessage,
  });

  return assistantMessage;
}

function parseMedicationFromResponse(userMessage) {
  // Simple pattern matching to extract medication info
  const medicationPattern =
    /(?:add|take|remind me about)\s+([a-zA-Z\s]+?)\s+(?:(\d+(?:\.\d+)?)\s*(?:mg|ml)?)?(?:.*?(?:at|every|times?|daily|morning|evening|night))\s*(.*?)(?:\.|$|,)/i;
  const match = userMessage.match(medicationPattern);

  if (match) {
    return {
      name: match[1].trim(),
      dosage: match[2] || "as prescribed",
      schedule: match[3].trim() || "as needed",
    };
  }

  return null;
}

function addMedication(name, dosage, schedule) {
  const medication = {
    id: medications.length + 1,
    name,
    dosage,
    schedule,
    addedAt: new Date().toISOString(),
  };

  medications.push(medication);
  return medication;
}

function getMedicationReminders() {
  const currentHour = new Date().getHours();
  const currentMinute = new Date().getMinutes();
  const currentTime = `${String(currentHour).padStart(2, "0")}:${String(currentMinute).padStart(2, "0")}`;

  // Simple reminder logic based on common schedules
  const reminders = medications.filter((med) => {
    const schedule = med.schedule.toLowerCase();

    // Check for time-based schedules
    if (schedule.includes("8am") && currentHour === 8) return true;
    if (schedule.includes("12pm") && currentHour === 12) return true;
    if (schedule.includes("6pm") && currentHour === 18) return true;
    if (schedule.includes("8pm") && currentHour === 20) return true;

    // Check for frequency-based schedules
    if (schedule.includes("every 8 hours")) {
      if ([0, 8, 16].includes(currentHour)) return true;
    }
    if (schedule.includes("every 12 hours")) {
      if ([0, 12].includes(currentHour)) return true;
    }
    if (schedule.includes("twice daily") && [8, 20].includes(currentHour)) {
      return true;
    }
    if (
      schedule.includes("three times") &&
      [8, 14, 20].includes(currentHour)
    ) {
      return true;
    }

    return false;
  });

  return reminders;
}

async function main() {
  console.log("\n=== Medication Reminder Assistant ===");
  console.log(
    "Welcome! I'm your medication reminder assistant powered by Claude."
  );
  console.log(
    "You can ask me to add medications, view reminders, or get help managing your medications."
  );
  console.log("Type 'exit' to quit, 'reminders' to see due medications.\n");

  // Demo: Add some example medications
  console.log("Adding example medications for demonstration...\n");
  addMedication("Aspirin", "500mg", "twice daily at 8am and 8pm");
  addMedication("Metformin", "1000mg", "three times daily");
  addMedication("Lisinopril", "10mg", "once daily at 8am");

  console.log("Example medications added. Type your message:\n");

  while (true) {
    const userInput = await question("You: ");

    if (userInput.toLowerCase() === "exit") {
      console.log(
        "Thank you for using the Medication Reminder Assistant. Take care!"
      );
      rl.close();
      break;
    }

    if (userInput.toLowerCase() === "reminders") {
      const reminders = getMedicationReminders();
      