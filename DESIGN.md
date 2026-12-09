
## when a radiologist finalizes a case in another service, how would you use Apache Kafka to start the summary so each case is summarized once, even when a message arrives twice?
- The radiologist's service sends case.finalized with the case ID.
- The consumer loads the case text from the database.
- The consumer redacts the owner data and calls the model.
- The summary is saved with the status pending.
- A reviewer approves it on the review page.
- The owner page shows only approved summaries.

- Duplicates: The consumer checks for a stored summary before it calls the model. A unique constraint on the case ID blocks a second copy. The consumer commits the offset only after the summary is saved.

## failed summary retry 
- If the consumer work fails (API error, timeout, invalid reply), the consumer does not commit the offset. It tries again for a set number of attempts, for example 3, with a longer wait for each attempt.
- The consumer does not retry a bad case ID. A retry cannot fix it. The message goes to the dead letter topic at once.
- A retried attempt never makes a second summary. The consumer checks for a stored summary first, and the unique case ID does not allow a copy.
- After all attempts, the failed message is sent to the topic `case.finalized.dlq` with the case ID, the error, and the number of attempts. Then the offset is committed, so other messages are not blocked.
- When a message appears in the dead letter topic, it starts an alert. An engineer reviews it, finds the cause, and fixes it. Then the engineer sends the message to `case.finalized` again. The duplicate check keeps this safe.

## where would a person review and approve the summary before a pet owner sees it?
- The summary is created with the status pending. The owner cannot see it.
- An authenticated staff member with the reviewer role opens the review page. The page shows the findings and the summary side by side.
- The person edits, approves, or rejects. The page calls protected endpoints.
- Only an approved summary is available to the owner.