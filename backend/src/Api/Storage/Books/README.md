# Private book PDFs

Copy each numbered book folder from the website package here, unchanged:

```
Storage/Books/01_Polity_Prelims_BookA_Notes/UPSCwithEshwar_Polity_Prelims_BookA_Notes_FULL_BOOK.pdf
Storage/Books/01_Polity_Prelims_BookA_Notes/UPSCwithEshwar_Polity_Prelims_BookA_Notes_FREE_SAMPLE.pdf
...
Storage/Books/44_ISDM_Mains_BookB_Model_Answers/...
```

- This folder is never served publicly. FULL_BOOK files are only sent after payment, as a
  personal copy with the buyer's mobile number stamped on every page (copy/print locked).
- FREE_SAMPLE files are sent only after the name/email/phone form.
- The 5 gallery JPGs per book go to the frontend instead: `frontend/public/books/<same folder>/`.
- To keep PDFs out of git, mount a persistent disk and set env `BookStorage__Path=/data/books`.
- Admin → Book Store → "PDF files" shows which books are uploaded.
