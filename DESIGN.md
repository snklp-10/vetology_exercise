
## when a radiologist finalizes a case in another service, how would you use Apache Kafka to start the summary so each case is summarized once, even when a message arrives twice?
- The radiologist's service sends case.finalized with the case ID.
- The consumer loads the case text from the database.
- The consumer redacts the owner data and calls the model.
- The summary is saved with the status pending.
- A reviewer approves it on the review page.
- The owner page shows only approved summaries.

- Duplicates: The consumer checks for a stored summary before it calls the model. A unique constraint on the case ID blocks a second copy. The consumer commits the offset only after the summary is saved.


## where would a person review and approve the summary before a pet owner sees it?
- The summary is created with the status pending. The owner cannot see it.
- An authenticated staff member with the reviewer role opens the review page. The page shows the findings and the summary side by side.
- The person edits, approves, or rejects. The page calls protected endpoints.
- Only an approved summary is available to the owner.