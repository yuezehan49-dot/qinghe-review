<div align="center">

[简体中文](README.md) · **English**

<img src="web/logo.svg" width="74" alt="Qinghe Review">

# Qinghe Review · 青禾协作

Compare proposed task changes with the messages that prompted them. Confirm each field before updating the task list.

<code>JavaScript</code> · <code>Node.js</code> · <code>CSV / JSON</code> · <code>Optional local inference</code>

[Try the sample](#try-the-sample) · [Import data](#import-data) · [Export and resume](#export-and-resume) · [Run and test](#run-and-test) · [Limits](#limits)

</div>

![The queue on the left and a proposed owner change with its exact source message on the right.](docs/review.png)

**Start with one decision.** The project lead assigns the design work for T-024 to 陈屿. The interface shows the current owner 林夏 beside the proposed owner and highlights the name in the original message. The task retains 林夏 until you confirm. The due date and acceptance criteria stay unchanged.

## Try the sample

The first visit opens a fictional spring market project, **春日市集筹备**. Use the browser edition or run a local copy as described below.

1. Open **变更核对**. The five tasks and six messages yield four suggested field changes and two questions in browser mode.
2. Select **责任人变更** and read the author and timestamp under **消息依据**. **全部原文** shows other messages in the batch. Choose **确认写入**, review the reason and confirm.
3. Select the due date and use **修改建议** to change a proposed value and document why. Use **否决** to decline an unsupported change. **记录处理** updates a follow-up without changing a task.
4. If something is missing, choose **补充建议**, select the task and field, and cite the relevant messages. Review this suggestion before writing it.
5. **任务清单** shows confirmed values and **批次记录** retains the original messages and decisions. Save the current project first, then use **更多操作 → 重新体验示例** to start the sample again.

On small screens, swipe the queue horizontally and select a card to see the evidence below.

<p align="center"><img src="docs/mobile.png" width="328" alt="Mobile review and confirmation controls"></p>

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
- **Model analysis** is optional when running the Node service. Configure local Qwen or APIex and choose a model and prompt under **分析设置**. A model can combine free-form messages but may miss or misread facts. The app checks task IDs, allowed fields and evidence references, and removes unchanged values. Reviewers must still verify the decision.

## Export and resume

| File | Contents |
| --- | --- |
| Project JSON | Task list, messages, pending suggestions, reviews and duplicate history. Transfer this file to resume on another device. |
| Task CSV | Six confirmed business columns. This snapshot excludes the review history. |
| Markdown | Original and proposed values, final decisions, reasons, evidence and unresolved questions. |

Use **导出结果** to save each file. For the next batch, load the previous project JSON, then the new message CSV. **更多操作 → 重置工作区** clears the current draft. Keep project files containing private conversations out of public repositories.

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

Run `npm test` for offline coverage of CSV handling, ambiguous roles, per-field decisions, manual additions, conflicts and project replay. Stop with Ctrl+C. See [web](web/), [extraction](web/extract.mjs), [validation and replay](web/core.mjs) and [prompts](prompts/).

## Limits

- Drafts live in browser storage without automatic device sync. Pages on the same origin may share storage. Use a trusted browser and export regularly.
- Files are capped at 8 MB. CSVs support 500 rows and 8,000 characters per field. Model requests have a 900,000-byte limit and a 180-second deadline. Split batches exceeding the local 5,400-token input limit.
- CSV cells that could be interpreted as formulas receive a leading apostrophe. JSON retains the original values. This app does not implement team accounts, automatic scheduling or message delivery.
- No separate open-source license is granted. Third-party models, runtimes and packages retain their own terms. Model weights are excluded.
