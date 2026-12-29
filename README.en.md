<div align="center">

[简体中文](README.md) · **English**

<img src="web/logo.svg" width="74" alt="Qinghe Review">

# Qinghe Review · 青禾协作

Compare proposed task changes with the messages that prompted them. Confirm each field before updating the task list.

<code>JavaScript</code> · <code>Node.js</code> · <code>CSV / JSON</code> · <code>Optional local inference</code>

[Try the sample](#try-the-sample) · [Check conflicting messages](#check-conflicting-messages) · [Import data](#import-data) · [Export and resume](#export-and-resume) · [Run and test](#run-and-test) · [Limits](#limits)

</div>

![The queue on the left and a proposed owner change with its exact source message on the right.](docs/review.png)

## Try the sample

The first visit opens **变更核对** with a fictional spring market project, **春日市集筹备**. Five tasks and seven messages yield **four suggested field changes and two follow-up questions**. Select **风险 3** to focus on a handoff, a deadline change and conflicting assignments.

1. Select **T-024 市集主视觉与延展设计**. Check the author and time of M-01 under **消息依据**. Expand **同一任务的其他消息** to read 林夏’s handoff update in M-02.
2. Select **确认写入**. This immediately changes the owner from 林夏 to 陈屿, leaves other fields intact and opens the next pending item in the current filter. Try **撤销** in the confirmation message. The owner reverts to 林夏 and the suggestion returns to the pending queue.
3. Select **T-025 摊主招募页面上线**. M-03 moves the deadline from April 10 to April 13. Choose **修改建议** to correct the proposed value or supply your own reason. If the evidence is insufficient, choose **否决** and enter a reason to keep the original value.

**撤销** applies only to the latest confirmation, edit or rejection in the current session. Once the message disappears, open the item under **已处理** to undo it. Refreshing the page, adding a suggestion, saving a follow-up or starting another analysis clears the previous undo option.

Press <kbd>/</kbd> on the review page to search this batch by task ID, name, cited message or review note. Outside input fields, use <kbd>←</kbd> and <kbd>→</kbd> to move through the filtered results. On mobile, tap **核对列表** to expand the list or use the **上一条** and **下一条** arrows.

<p align="center"><img src="docs/mobile.png" width="328" alt="Mobile review and confirmation controls"></p>

## Check conflicting messages

Clear the search and select **开幕日摄影安排** (T-027) under **风险** or **待核实**. M-05 assigns event photography to 宋宁, while M-07 names 许晨. The current owner is still 顾南.

![Two candidates for T-027, 宋宁 and 许晨, shown alongside their source message IDs.](docs/conflict.png)

1. Suppose the project lead has confirmed 许晨. Select **核实后提议**, choose **M-07 · 许晨**, document the verification and select **加入核对列表**. This saves the follow-up and adds a pending suggestion. The task still lists 顾南.
2. Select **确认写入** on the new suggestion, review the evidence in the dialog and confirm. **任务清单** now shows 许晨. To record a follow-up alone, use **记录处理**. To add a missed change, choose **补充建议**, select the field and cite the messages.

**风险** shows pending items flagged from explicit statements and candidate values in the current batch. For dates without years, day counts require the same month and exclude February 29. The rules can miss indirect wording and conflicts across batches. The app leaves the choice of conflicting values to you, regardless of message order. It sends no notifications and makes no automatic scheduling changes.

**When instructions change**　Import messages in their original order. In browser mode, if an assignment and a new deadline are followed by “负责人不变” for the same task, both messages are shown for review and the date remains independently actionable. A bare “撤回上一条” can refer only to the immediately preceding message from the same source with one identifiable task. Invalid calendar dates require verification. Equivalent dates such as “04月15号” and “4 月 15 日” share a single suggestion with both sources.

Use **批次记录 → 查看核对** to revisit decisions. On an empty import page, choose **打开示例**. If you already have a draft, export anything you want to keep before choosing **更多操作 → 重新体验示例**.

## Import data

Select **导入数据**, then **清单示例** and **聊天示例** for sample files. Drop each CSV into its corresponding panel, check the previews and select **开始分析**. Resolve pending fields first, or export a project and reset the workspace.

![Import panel with task and message templates](docs/import.png)

| File | Required Chinese headers |
| --- | --- |
| Task list | 编号、工作项、责任人、当前安排、截止日、验收条件 |
| Messages | 编号、时间、来源、内容 |

Use UTF-8 with an optional BOM. Standard quoted commas, quotes and multiline fields are supported. IDs must be unique within a file. Identical messages are skipped on subsequent imports. A changed timestamp, source or body under an existing message ID triggers a conflict.

### Extraction options

- **Browser rules · 浏览器提取** run locally without an AI model. Use one known task ID and a project management role such as 项目负责人 or 项目经理. Examples include “D-12 改由林溪接手。” for reassignment, “D-12 截止日改为 6 月 8 日。” for a date and “D-12 当前安排更新为等待打样。” for progress. Ambiguous requests, conflicting messages and unmatched text are flagged for review. Role names are supplied by the file and are not identity verification.
- **Model analysis** is optional when running the Node service. Configure local Qwen or APIex and choose the extraction method and prompt under **更多操作 → 分析设置**. A model can combine free-form messages but may miss or misread facts. The app checks task IDs, allowed fields and evidence references, and removes unchanged values. Reviewers must still verify the decision.

## Export and resume

| File | Contents |
| --- | --- |
| Project JSON | Task list, messages, pending suggestions, reviews and duplicate history. Transfer this file to resume on another device. |
| Task CSV | Six confirmed business columns. This snapshot excludes the review history. |
| Markdown | Original and proposed values, final decisions, reasons, evidence and unresolved questions. |

Open **导出结果** to check pending suggestions and questions, then save each file you need. Pending fields retain their original values. Once you have reviewed all field suggestions in your project, choose **任务清单 → 导入下一批** to add a new message CSV. After switching devices or clearing a draft, first load the project JSON in the **任务清单** import panel. **更多操作 → 重置工作区** clears the current draft. Keep project files containing private conversations out of public repositories.

## Run and test

Use Node.js 22.13 or later. Unpack or clone the repository and run the following in its root directory. No install or build step is needed for the static edition. Open the local HTTP address printed in the terminal.

```sh
npm run preview
```

For local model inference, run setup once and then launch the server.

```sh
npm run setup:local
npm start
```

The installer uses npm and curl to download node-llama-cpp 3.22.5 and [Qwen3-4B-Instruct-2507 Q4_K_M](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF). It verifies the 2.5 GB model file. Allow 4 GB of disk space and use a platform supported by the prebuilt runtime. An existing `.env` is preserved. Follow the printed instructions to switch modes. Inference runs locally.

For APIex, copy [.env.example](.env.example) to `.env`, set `MODE=apiex` and a valid `APIEX_KEY`, then run `npm start`. This mode sends the current task list and new messages to the provider. Check that sharing is permitted. The static client does not read API keys. A successful remote response with a valid key remains unverified.

Run `npm test` for offline coverage of CSV handling, search and related messages, field decisions and undo, risk alerts and project replay. Stop with Ctrl+C. See [web](web/), [extraction and search](web/extract.mjs), [risk rules](web/risk.mjs), [validation and replay](web/core.mjs) and [prompts](prompts/).

## Limits

- Drafts live in browser storage without automatic device sync. A tab that detects a newer project in another tab pauses saving. Export any work you need to keep before selecting **载入最新草稿**. Use a trusted browser and export regularly.
- CSVs support up to 8 MB, 500 rows and 8,000 characters per field. Project JSON imports support up to 64 MB, which may exceed browser storage capacity. The importer checks suggestions, questions and evidence references and rejects missing or mismatched records. Model requests have a 900,000-byte limit and a 180-second deadline. Split batches exceeding the local 5,400-token input limit.
- CSV cells that could be interpreted as formulas receive a leading apostrophe. JSON retains the original values. This app does not implement team accounts, automatic scheduling or message delivery.
- No separate open-source license is granted. Third-party models, runtimes and packages retain their own terms. Model weights are excluded.
