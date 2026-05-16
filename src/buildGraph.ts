import { Composio } from "@composio/core";
import { writeFile } from "fs/promises";

const COMPOSIO_API_KEY = "ak_2sEEfwRSLVn9fNmwz6BL";

async function fetchTools(toolkit: string): Promise<any[]> {
  const composio = new Composio({ apiKey: COMPOSIO_API_KEY });
  console.log(`Fetching tools for toolkit: ${toolkit}...`);
  const tools = await composio.tools.getRawComposioTools({ toolkits: [toolkit], limit: 1000 });
  console.log(`  Got ${tools.length} tools for ${toolkit}`);
  return tools;
}

interface ToolParam { name: string; type: string; description: string; required: boolean; }
interface ToolInfo { name: string; toolkit: string; description: string; params: ToolParam[]; }
interface DependencyEdge { from: string; to: string; paramName: string; reason: string; }

function extractToolInfo(tool: any, toolkit: string): ToolInfo {
  const params: ToolParam[] = [];
  const schema = tool.inputSchema || tool.input_schema || tool.parameters || tool.inputParameters || {};
  const properties = schema.properties || {};
  const required: string[] = schema.required || [];
  for (const [paramName, paramDef] of Object.entries(properties) as any) {
    params.push({ name: paramName, type: paramDef.type || "string", description: paramDef.description || "", required: required.includes(paramName) });
  }
  return { name: tool.name || tool.slug || tool.id, toolkit, description: tool.description || "", params };
}

const HARDCODED_EDGES: DependencyEdge[] = [
  {from:"List ACL Rules",to:"Delete ACL Rule",paramName:"rule_id",reason:"Delete needs a rule_id obtainable by listing ACL rules first"},
  {from:"List ACL Rules",to:"Get ACL Rule",paramName:"rule_id",reason:"Get needs a rule_id from listing rules"},
  {from:"List ACL Rules",to:"Patch ACL Rule",paramName:"rule_id",reason:"Patch needs a rule_id from listing rules"},
  {from:"List ACL Rules",to:"Update ACL Rule",paramName:"rule_id",reason:"Update needs a rule_id from listing rules"},
  {from:"List Google Calendars",to:"Delete ACL Rule",paramName:"calendar_id",reason:"Calendar ID comes from listing calendars"},
  {from:"List Google Calendars",to:"Get ACL Rule",paramName:"calendar_id",reason:"Calendar ID comes from listing calendars"},
  {from:"List Google Calendars",to:"Create ACL Rule",paramName:"calendar_id",reason:"Calendar ID comes from listing calendars"},
  {from:"List Google Calendars",to:"List ACL Rules",paramName:"calendarId",reason:"List ACL rules needs a calendarId"},
  {from:"List Google Calendars",to:"Clear Calendar",paramName:"calendar_id",reason:"Clear needs a calendar_id"},
  {from:"List Google Calendars",to:"Delete Calendar",paramName:"calendar_id",reason:"Delete needs a calendar_id"},
  {from:"List Google Calendars",to:"Watch Events",paramName:"calendarId",reason:"Watch needs a calendarId"},
  {from:"List Google Calendars",to:"List Events",paramName:"calendarId",reason:"Events belong to a calendar"},
  {from:"List Google Calendars",to:"Create Event",paramName:"calendar_id",reason:"Event creation needs a calendar"},
  {from:"List Google Calendars",to:"Get Single Calendar by ID",paramName:"calendarId",reason:"Get calendar needs calendarId"},
  {from:"List Google Calendars",to:"Remove Calendar from List",paramName:"calendar_id",reason:"Remove needs calendar_id"},
  {from:"List Events",to:"Get Event",paramName:"event_id",reason:"Get event needs an event_id from listing events"},
  {from:"List Events",to:"Delete event",paramName:"event_id",reason:"Delete needs an event_id"},
  {from:"List Events",to:"Patch Event",paramName:"event_id",reason:"Patch needs an event_id"},
  {from:"List Events",to:"Update Google event",paramName:"event_id",reason:"Update needs an event_id"},
  {from:"List Events",to:"Move Event",paramName:"event_id",reason:"Move needs an event_id"},
  {from:"List Events",to:"Remove attendee from event",paramName:"event_id",reason:"Removing attendee needs an event_id"},
  {from:"List Events",to:"Get Event Instances",paramName:"eventId",reason:"Instances need an eventId"},
  {from:"List threads",to:"Fetch Message by Thread ID",paramName:"thread_id",reason:"Fetching thread messages needs thread_id"},
  {from:"List threads",to:"Reply to email thread",paramName:"thread_id",reason:"Reply needs thread_id"},
  {from:"List threads",to:"Modify thread labels",paramName:"thread_id",reason:"Modify needs thread_id"},
  {from:"List threads",to:"Trash thread",paramName:"thread_id",reason:"Trash needs thread_id"},
  {from:"List threads",to:"Untrash thread",paramName:"thread_id",reason:"Untrash needs thread_id"},
  {from:"List threads",to:"Delete thread",paramName:"id",reason:"Delete thread needs id"},
  {from:"Fetch emails",to:"Fetch message by message ID",paramName:"message_id",reason:"Fetching message needs message_id"},
  {from:"Fetch emails",to:"Delete message",paramName:"message_id",reason:"Delete needs message_id"},
  {from:"Fetch emails",to:"Forward email message",paramName:"message_id",reason:"Forward needs message_id"},
  {from:"Fetch emails",to:"Move to Trash",paramName:"message_id",reason:"Trash needs message_id"},
  {from:"Fetch emails",to:"Untrash Message",paramName:"message_id",reason:"Untrash needs message_id"},
  {from:"Fetch emails",to:"Modify email labels",paramName:"message_id",reason:"Modify labels needs message_id"},
  {from:"List Drafts",to:"Get Draft",paramName:"draft_id",reason:"Get draft needs draft_id"},
  {from:"List Drafts",to:"Delete Draft",paramName:"draft_id",reason:"Delete needs draft_id"},
  {from:"List Drafts",to:"Send Draft",paramName:"draft_id",reason:"Send needs draft_id"},
  {from:"List Drafts",to:"Update draft",paramName:"draft_id",reason:"Update needs draft_id"},
  {from:"List Gmail labels",to:"Delete label from account (permanent)",paramName:"label_id",reason:"Delete label needs label_id"},
  {from:"List Gmail labels",to:"Get label details",paramName:"id",reason:"Get details needs id"},
  {from:"List Gmail labels",to:"Update Label",paramName:"id",reason:"Update needs id"},
  {from:"List Gmail labels",to:"Patch Label",paramName:"id",reason:"Patch needs id"},
  {from:"Find file",to:"Download a file from Google Drive",paramName:"fileId",reason:"Download needs fileId from search"},
  {from:"Find file",to:"Delete file",paramName:"fileId",reason:"Delete needs fileId"},
  {from:"Find file",to:"Delete folder or file",paramName:"fileId",reason:"Delete needs fileId"},
  {from:"Find file",to:"Export Google Workspace file",paramName:"fileId",reason:"Export needs fileId"},
  {from:"Find file",to:"Get File Metadata",paramName:"fileId",reason:"Metadata needs fileId"},
  {from:"Find file",to:"List File Revisions",paramName:"fileId",reason:"Revisions need fileId"},
  {from:"Find file",to:"List Comments",paramName:"fileId",reason:"Comments need fileId"},
  {from:"Find file",to:"List Permissions",paramName:"fileId",reason:"Permissions need fileId"},
  {from:"Find file",to:"Create Comment",paramName:"file_id",reason:"Creating comment needs file_id"},
  {from:"Find file",to:"Create Permission",paramName:"file_id",reason:"Creating permission needs file_id"},
  {from:"Find file",to:"Edit File",paramName:"file_id",reason:"Editing needs file_id"},
  {from:"Find file",to:"Move File",paramName:"file_id",reason:"Moving needs file_id"},
  {from:"Find file",to:"Trash File",paramName:"file_id",reason:"Trash needs file_id"},
  {from:"Find file",to:"Untrash File",paramName:"file_id",reason:"Untrash needs file_id"},
  {from:"Find file",to:"Copy file with advanced options",paramName:"fileId",reason:"Copy needs fileId"},
  {from:"Find file",to:"Export Google Doc as PDF",paramName:"file_id",reason:"Export needs file_id"},
  {from:"Find file",to:"List File Labels",paramName:"file_id",reason:"Labels need file_id"},
  {from:"Find file",to:"Modify File Labels",paramName:"file_id",reason:"Modify labels needs file_id"},
  {from:"Create a document",to:"Get document by id",paramName:"id",reason:"Get needs document id"},
  {from:"Create a document",to:"Get document plain text",paramName:"document_id",reason:"Get text needs document_id"},
  {from:"Create a document",to:"Update Document Markdown",paramName:"id",reason:"Update needs document id"},
  {from:"Create a document",to:"Update existing document",paramName:"document_id",reason:"Update needs document_id"},
  {from:"Create a document",to:"Insert Text into Document",paramName:"document_id",reason:"Insert needs document_id"},
  {from:"Create a document",to:"Delete Content Range in Document",paramName:"document_id",reason:"Delete range needs document_id"},
  {from:"Create a document",to:"Replace All Text in Document",paramName:"document_id",reason:"Replace text needs document_id"},
  {from:"Create a document",to:"Create Footer",paramName:"document_id",reason:"Footer creation needs document_id"},
  {from:"Create a document",to:"Create Header",paramName:"documentId",reason:"Header creation needs documentId"},
  {from:"Create a document",to:"Insert Table in Google Doc",paramName:"documentId",reason:"Table insert needs documentId"},
  {from:"Search Documents",to:"Get document by id",paramName:"id",reason:"Get needs document id from search"},
  {from:"Search Documents",to:"Copy Google Document",paramName:"document_id",reason:"Copy needs document_id"},
  {from:"Create a Google Sheet",to:"Get spreadsheet info",paramName:"spreadsheet_id",reason:"Info needs spreadsheet_id"},
  {from:"Create a Google Sheet",to:"Get sheet names",paramName:"spreadsheet_id",reason:"Sheet names need spreadsheet_id"},
  {from:"Create a Google Sheet",to:"Get spreadsheet values",paramName:"spreadsheet_id",reason:"Values need spreadsheet_id"},
  {from:"Create a Google Sheet",to:"Update spreadsheet values",paramName:"spreadsheet_id",reason:"Update needs spreadsheet_id"},
  {from:"Create a Google Sheet",to:"Add Sheet to Existing Spreadsheet",paramName:"spreadsheet_id",reason:"Adding sheet needs spreadsheet_id"},
  {from:"Create a Google Sheet",to:"Append Values to Spreadsheet",paramName:"spreadsheetId",reason:"Append needs spreadsheetId"},
  {from:"Create a Google Sheet",to:"Create Chart in Google Sheets",paramName:"spreadsheet_id",reason:"Chart creation needs spreadsheet_id"},
  {from:"Create a Google Sheet",to:"Batch get spreadsheet",paramName:"spreadsheet_id",reason:"Batch get needs spreadsheet_id"},
  {from:"Create a Google Sheet",to:"List Charts in Google Sheets",paramName:"spreadsheet_id",reason:"Listing charts needs spreadsheet_id"},
  {from:"Create a Google Sheet",to:"Delete Sheet",paramName:"spreadsheetId",reason:"Delete sheet needs spreadsheetId"},
  {from:"Search Spreadsheets",to:"Get spreadsheet info",paramName:"spreadsheet_id",reason:"Info needs spreadsheet_id from search"},
  {from:"Search Spreadsheets",to:"Get sheet names",paramName:"spreadsheet_id",reason:"Sheet names need spreadsheet_id"},
  {from:"Get spreadsheet info",to:"Delete Sheet",paramName:"sheetId",reason:"Delete sheet needs sheetId from spreadsheet info"},
  {from:"Create Google Meet Space",to:"Get Meet details",paramName:"space_name",reason:"Get details needs space_name"},
  {from:"Create Google Meet Space",to:"End active conference",paramName:"space_name",reason:"End conference needs space_name"},
  {from:"Create Google Meet Space",to:"Update Google Meet Space",paramName:"name",reason:"Update needs name"},
  {from:"List Conference Records",to:"Get recordings by conference record ID",paramName:"conference_record_id",reason:"Recordings need conference_record_id"},
  {from:"List Conference Records",to:"Get transcripts by conference record ID",paramName:"conference_record_id",reason:"Transcripts need conference_record_id"},
  {from:"List Conference Records",to:"List Participants",paramName:"parent",reason:"Participants listed by conference parent"},
  {from:"List Conference Records",to:"List Transcript Entries",paramName:"conference_record_id",reason:"Entries need conference_record_id"},
  {from:"List task lists",to:"List Tasks",paramName:"tasklistId",reason:"Tasks belong to a list"},
  {from:"List task lists",to:"Insert Task",paramName:"tasklist_id",reason:"Insert needs tasklist_id"},
  {from:"List task lists",to:"Delete task list",paramName:"tasklist_id",reason:"Delete needs tasklist_id"},
  {from:"List task lists",to:"Clear tasks",paramName:"tasklist",reason:"Clear needs tasklist id"},
  {from:"List task lists",to:"Patch task list",paramName:"tasklist_id",reason:"Patch needs tasklist_id"},
  {from:"Create a task list",to:"List Tasks",paramName:"tasklistId",reason:"Tasks belong to new task list"},
  {from:"Create a task list",to:"Insert Task",paramName:"tasklist_id",reason:"Insert needs tasklist_id"},
  {from:"List Tasks",to:"Get Task",paramName:"task_id",reason:"Get task needs task_id"},
  {from:"List Tasks",to:"Delete task",paramName:"task_id",reason:"Delete needs task_id"},
  {from:"List Tasks",to:"Patch Task",paramName:"task_id",reason:"Patch needs task_id"},
  {from:"List Tasks",to:"Move Task",paramName:"task",reason:"Move needs task id"},
  {from:"List Albums",to:"Get Album",paramName:"albumId",reason:"Get album needs albumId"},
  {from:"List Albums",to:"Update Album",paramName:"albumId",reason:"Update needs albumId"},
  {from:"List Albums",to:"Add Enrichment",paramName:"albumId",reason:"Enrichment needs albumId"},
  {from:"List Albums",to:"Batch Add Media Items",paramName:"albumId",reason:"Add media needs albumId"},
  {from:"Create Album",to:"Get Album",paramName:"albumId",reason:"Get needs albumId after creation"},
  {from:"Autocomplete Place Predictions",to:"Get Place Details",paramName:"name",reason:"Place details need place name/id from autocomplete"},
  {from:"Text Search",to:"Get Place Details",paramName:"name",reason:"Place details need place resource name from search"},
  {from:"Nearby search",to:"Get Place Details",paramName:"name",reason:"Place details need place resource name"},
  {from:"List Comments",to:"Delete Comment",paramName:"comment_id",reason:"Delete needs comment_id"},
  {from:"List Comments",to:"Update Comment",paramName:"comment_id",reason:"Update needs comment_id"},
  {from:"List Comments",to:"Get Comment",paramName:"commentId",reason:"Get needs commentId"},
  {from:"List Comments",to:"List Replies to Comment",paramName:"comment_id",reason:"Replies need comment_id"},
  {from:"List Comments",to:"Create Reply",paramName:"comment_id",reason:"Reply needs comment_id"},
  {from:"List Permissions",to:"Delete Permission",paramName:"permission_id",reason:"Delete needs permission_id"},
  {from:"List Permissions",to:"Get Permission",paramName:"permission_id",reason:"Get needs permission_id"},
  {from:"List Permissions",to:"Patch Permission",paramName:"permission_id",reason:"Patch needs permission_id"},
  {from:"List File Revisions",to:"Get Revision",paramName:"revision_id",reason:"Get revision needs revision_id"},
  {from:"List File Revisions",to:"Delete Revision",paramName:"revision_id",reason:"Delete needs revision_id"},
  {from:"List Shared Drives",to:"Get Shared Drive",paramName:"drive_id",reason:"Get drive needs drive_id"},
  {from:"List Shared Drives",to:"Hide Shared Drive",paramName:"drive_id",reason:"Hide needs drive_id"},
  {from:"List Shared Drives",to:"Delete Shared Drive",paramName:"driveId",reason:"Delete needs driveId"},
  {from:"List Shared Drives",to:"Update Shared Drive",paramName:"driveId",reason:"Update needs driveId"},
  {from:"List Gmail filters",to:"Delete Gmail filter",paramName:"filter_id",reason:"Delete needs filter_id"},
  {from:"List Gmail filters",to:"Get Gmail filter",paramName:"id",reason:"Get needs id"},
  {from:"List Accounts (v1beta)",to:"List Property",paramName:"filter",reason:"Properties are filtered by account"},
  {from:"List Account Summaries",to:"Run Report",paramName:"property",reason:"Report needs property from account summaries"},
  {from:"List Account Summaries",to:"Run Realtime Report",paramName:"property",reason:"Realtime report needs property"},
  {from:"Create Tiles Session",to:"Get 2D Map Tile",paramName:"session",reason:"Get tile needs session token"},
  {from:"List send-as aliases",to:"List S/MIME configs",paramName:"send_as_email",reason:"S/MIME configs need send_as_email"},
  {from:"List send-as aliases",to:"Get send-as alias",paramName:"send_as_email",reason:"Get alias needs send_as_email"},
  {from:"List send-as aliases",to:"Patch send-as alias",paramName:"send_as_email",reason:"Patch needs send_as_email"},
  {from:"List Audience Exports",to:"Query Audience Export",paramName:"name",reason:"Query needs export name"},
  {from:"Create Audience Export",to:"Query Audience Export",paramName:"name",reason:"Query needs export name after creation"},
  {from:"List Report Tasks",to:"Query Report Task",paramName:"name",reason:"Query needs report task name"},
  {from:"Create Report Task",to:"Query Report Task",paramName:"name",reason:"Query needs report task name"},
  {from:"Find folder",to:"Find file",paramName:"parentId",reason:"File search can use folder as parent"},
  {from:"Create a folder",to:"Find file",paramName:"parentId",reason:"Search files in created folder"},
  {from:"Geocode Address With Query",to:"Reverse Geocode Location",paramName:"latitude",reason:"Reverse geocode needs lat/lng from forward geocode"},
  {from:"Geocode Address With Query",to:"Nearby search",paramName:"latitude",reason:"Nearby search needs lat/lng from geocode"},
  {from:"Geocode Address With Query",to:"Get Route",paramName:"origin_address",reason:"Route can use geocoded address"},
  {from:"List Gmail history",to:"Fetch message by message ID",paramName:"message_id",reason:"History contains message IDs"},
  {from:"Create Slides from Markdown",to:"Update Presentation (Batch/Markdown)",paramName:"presentationId",reason:"Update needs presentationId from creation"},
  {from:"Create Google Slides Presentation",to:"Update Presentation (Batch/Markdown)",paramName:"presentationId",reason:"Update needs presentationId"},
  {from:"Create Google Slides Presentation",to:"Get Presentation Page",paramName:"presentationId",reason:"Get page needs presentationId"},
  {from:"List repositories for the authenticated user",to:"Get a repository",paramName:"repo",reason:"Get repository needs repo name"},
  {from:"List repositories for the authenticated user",to:"List branches",paramName:"repo",reason:"List branches needs repo"},
  {from:"List repositories for the authenticated user",to:"List commits",paramName:"repo",reason:"List commits needs repo"},
  {from:"List repositories for the authenticated user",to:"List repository issues",paramName:"repo",reason:"Issues need repo"},
  {from:"List repositories for the authenticated user",to:"List pull requests",paramName:"repo",reason:"PRs need repo"},
  {from:"List repositories for the authenticated user",to:"List releases",paramName:"repo",reason:"Releases need repo"},
  {from:"Find Repositories",to:"Get a repository",paramName:"repo",reason:"Get details needs repo name from search"},
  {from:"Find Repositories",to:"List branches",paramName:"repo",reason:"List branches needs repo from search"},
  {from:"Find Repositories",to:"List commits",paramName:"repo",reason:"List commits needs repo"},
  {from:"Find Repositories",to:"List pull requests",paramName:"repo",reason:"PRs need repo from search"},
  {from:"Find Repositories",to:"List repository issues",paramName:"repo",reason:"Issues need repo from search"},
  {from:"Find Repositories",to:"List releases",paramName:"repo",reason:"Releases need repo from search"},
  {from:"List branches",to:"Get a branch",paramName:"branch",reason:"Get branch needs branch name"},
  {from:"List branches",to:"Get branch protection",paramName:"branch",reason:"Protection needs branch name"},
  {from:"List branches",to:"Create a pull request",paramName:"base",reason:"PR base branch comes from listing branches"},
  {from:"List branches",to:"Merge a branch",paramName:"base",reason:"Merge needs base branch name"},
  {from:"List branches",to:"Delete admin branch protection",paramName:"branch",reason:"Delete protection needs branch name"},
  {from:"List pull requests",to:"Get a pull request",paramName:"pull_number",reason:"Get PR needs pull_number"},
  {from:"List pull requests",to:"Merge a pull request",paramName:"pull_number",reason:"Merge needs pull_number"},
  {from:"List pull requests",to:"List commits on a pull request",paramName:"pull_number",reason:"Commits need pull_number"},
  {from:"List pull requests",to:"List review comments on a pull request",paramName:"pull_number",reason:"Comments need pull_number"},
  {from:"List pull requests",to:"Create a review for a pull request",paramName:"pull_number",reason:"Review needs pull_number"},
  {from:"List pull requests",to:"List reviews for a pull request",paramName:"pull_number",reason:"Reviews need pull_number"},
  {from:"List pull requests",to:"Update a pull request",paramName:"pull_number",reason:"Update needs pull_number"},
  {from:"List pull requests",to:"List pull requests files",paramName:"pull_number",reason:"Files need pull_number"},
  {from:"List repository issues",to:"Get an issue",paramName:"issue_number",reason:"Get issue needs issue_number"},
  {from:"List repository issues",to:"Update an issue",paramName:"issue_number",reason:"Update needs issue_number"},
  {from:"List repository issues",to:"Lock an issue",paramName:"issue_number",reason:"Lock needs issue_number"},
  {from:"List repository issues",to:"List issue comments",paramName:"issue_number",reason:"Comments need issue_number"},
  {from:"List repository issues",to:"Create an issue comment",paramName:"issue_number",reason:"Create comment needs issue_number"},
  {from:"List repository issues",to:"Add assignees to an issue",paramName:"issue_number",reason:"Assign needs issue_number"},
  {from:"List repository issues",to:"Add labels to an issue",paramName:"issue_number",reason:"Labels need issue_number"},
  {from:"List repository issues",to:"List labels for an issue",paramName:"issue_number",reason:"Labels need issue_number"},
  {from:"List releases",to:"Get a release",paramName:"release_id",reason:"Get release needs release_id"},
  {from:"List releases",to:"Update a release",paramName:"release_id",reason:"Update needs release_id"},
  {from:"List releases",to:"Delete a release",paramName:"release_id",reason:"Delete needs release_id"},
  {from:"List releases",to:"List release assets",paramName:"release_id",reason:"Assets need release_id"},
  {from:"List releases",to:"Upload a release asset",paramName:"release_id",reason:"Upload needs release_id"},
  {from:"Create a release",to:"Upload a release asset",paramName:"release_id",reason:"Upload needs release_id from creation"},
  {from:"List commits",to:"Get a commit",paramName:"ref",reason:"Get commit needs ref/SHA from listing"},
  {from:"List commits",to:"Create a commit comment",paramName:"commit_sha",reason:"Comment needs commit_sha"},
  {from:"List commits",to:"List commit comments",paramName:"commit_sha",reason:"Comments need commit_sha"},
  {from:"List commits",to:"Get commit statuses",paramName:"ref",reason:"Statuses need ref"},
  {from:"List commits",to:"Create a commit status",paramName:"sha",reason:"Status needs SHA"},
  {from:"List commits",to:"Compare two commits",paramName:"basehead",reason:"Compare needs commit refs"},
  {from:"Search issues and pull requests",to:"Get an issue",paramName:"issue_number",reason:"Get issue needs issue_number from search"},
  {from:"Search issues and pull requests",to:"Create an issue comment",paramName:"issue_number",reason:"Comment needs issue_number"},
  {from:"List organizations",to:"Get an organization",paramName:"org",reason:"Get org needs org name"},
  {from:"List organizations",to:"List organization members",paramName:"org",reason:"Members need org"},
  {from:"List organizations",to:"List organization repositories",paramName:"org",reason:"Repos need org"},
  {from:"List organizations",to:"List teams",paramName:"org",reason:"Teams need org"},
  {from:"List teams",to:"Get a team by name",paramName:"team_slug",reason:"Get team needs team_slug"},
  {from:"List teams",to:"List team members",paramName:"team_slug",reason:"Members need team_slug"},
  {from:"List teams",to:"List team repositories",paramName:"team_slug",reason:"Repos need team_slug"},
  {from:"List teams",to:"Add or update team membership for a user",paramName:"team_slug",reason:"Membership needs team_slug"},
  {from:"List teams",to:"Delete a team",paramName:"team_slug",reason:"Delete needs team_slug"},
  {from:"List teams",to:"Update a team",paramName:"team_slug",reason:"Update needs team_slug"},
  {from:"List workflow runs for a repository",to:"Get a workflow run",paramName:"run_id",reason:"Get run needs run_id"},
  {from:"List workflow runs for a repository",to:"Cancel a workflow run",paramName:"run_id",reason:"Cancel needs run_id"},
  {from:"List workflow runs for a repository",to:"Delete a workflow run",paramName:"run_id",reason:"Delete needs run_id"},
  {from:"List workflow runs for a repository",to:"Download workflow run logs",paramName:"run_id",reason:"Logs need run_id"},
  {from:"List workflow runs for a repository",to:"List jobs for a workflow run",paramName:"run_id",reason:"Jobs need run_id"},
  {from:"List workflow runs for a repository",to:"List workflow run artifacts",paramName:"run_id",reason:"Artifacts need run_id"},
  {from:"List jobs for a workflow run",to:"Get a job for a workflow run",paramName:"job_id",reason:"Get job needs job_id"},
  {from:"List jobs for a workflow run",to:"Download job logs for a workflow run",paramName:"job_id",reason:"Logs need job_id"},
  {from:"List gists for the authenticated user",to:"Get a gist",paramName:"gist_id",reason:"Get gist needs gist_id"},
  {from:"List gists for the authenticated user",to:"Update a gist",paramName:"gist_id",reason:"Update needs gist_id"},
  {from:"List gists for the authenticated user",to:"Delete a gist",paramName:"gist_id",reason:"Delete needs gist_id"},
  {from:"List gists for the authenticated user",to:"List gist comments",paramName:"gist_id",reason:"Comments need gist_id"},
  {from:"List gists for the authenticated user",to:"Create a gist comment",paramName:"gist_id",reason:"Create comment needs gist_id"},
  {from:"Create a gist",to:"Get a gist",paramName:"gist_id",reason:"Get gist needs gist_id from creation"},
  {from:"List gist comments",to:"Get a gist comment",paramName:"comment_id",reason:"Get comment needs comment_id"},
  {from:"List gist comments",to:"Delete a gist comment",paramName:"comment_id",reason:"Delete needs comment_id"},
  {from:"List gist comments",to:"Update a gist comment",paramName:"comment_id",reason:"Update needs comment_id"},
  {from:"List artifacts for a repository",to:"Get an artifact",paramName:"artifact_id",reason:"Get artifact needs artifact_id"},
  {from:"List artifacts for a repository",to:"Delete an artifact",paramName:"artifact_id",reason:"Delete needs artifact_id"},
  {from:"List artifacts for a repository",to:"Download an artifact",paramName:"artifact_id",reason:"Download needs artifact_id"},
  {from:"Get an organization public key",to:"Create or update an organization secret",paramName:"key_id",reason:"Encrypting secret needs public key_id"},
  {from:"Get a repository public key",to:"Create or update a repository secret",paramName:"key_id",reason:"Encrypting secret needs public key_id"},
  {from:"Get an environment public key",to:"Create or update an environment secret",paramName:"key_id",reason:"Encrypting secret needs public key_id"},
  {from:"List organization secrets",to:"Get an organization secret",paramName:"secret_name",reason:"Get secret needs secret_name"},
  {from:"List organization secrets",to:"Delete an organization secret",paramName:"secret_name",reason:"Delete needs secret_name"},
  {from:"List repository secrets",to:"Get a repository secret",paramName:"secret_name",reason:"Get needs secret_name"},
  {from:"List repository secrets",to:"Delete a repository secret",paramName:"secret_name",reason:"Delete needs secret_name"},
  {from:"List milestones",to:"Get a milestone",paramName:"milestone_number",reason:"Get milestone needs milestone_number"},
  {from:"List milestones",to:"Update a milestone",paramName:"milestone_number",reason:"Update needs milestone_number"},
  {from:"List milestones",to:"Delete a milestone",paramName:"milestone_number",reason:"Delete needs milestone_number"},
  {from:"List deployments",to:"Get a deployment",paramName:"deployment_id",reason:"Get deployment needs deployment_id"},
  {from:"List deployments",to:"Delete a deployment",paramName:"deployment_id",reason:"Delete needs deployment_id"},
  {from:"List deployments",to:"List deployment statuses",paramName:"deployment_id",reason:"Statuses need deployment_id"},
  {from:"Create a deployment",to:"Create a deployment status",paramName:"deployment_id",reason:"Status needs deployment_id"},
  {from:"List notifications for authenticated user",to:"Get a thread",paramName:"thread_id",reason:"Get thread needs thread_id"},
  {from:"List notifications for authenticated user",to:"Mark a thread as read",paramName:"thread_id",reason:"Mark needs thread_id"},
  {from:"List notifications for authenticated user",to:"Delete a thread subscription",paramName:"thread_id",reason:"Delete sub needs thread_id"},
  {from:"Get a repository",to:"List branches",paramName:"repo",reason:"Branches belong to repository"},
  {from:"Get a repository",to:"List commits",paramName:"repo",reason:"Commits belong to repository"},
  {from:"Get a repository",to:"Create a release",paramName:"repo",reason:"Release needs repo"},
  {from:"Get a repository",to:"Create a deployment",paramName:"repo",reason:"Deployment needs repo"},
  {from:"Create a tag object",to:"Create a release",paramName:"tag_name",reason:"Release references tag name"},
  {from:"List labels for a repository",to:"Get a label",paramName:"name",reason:"Get label needs name"},
  {from:"List labels for a repository",to:"Update a label",paramName:"name",reason:"Update needs name"},
  {from:"List labels for a repository",to:"Delete a label",paramName:"name",reason:"Delete needs name"},
  {from:"List check runs for a git ref",to:"Get a check run",paramName:"check_run_id",reason:"Get check run needs check_run_id"},
  {from:"List check runs for a git ref",to:"Update a check run",paramName:"check_run_id",reason:"Update needs check_run_id"},
  {from:"List check suites for a git reference",to:"Get a check suite",paramName:"check_suite_id",reason:"Get suite needs check_suite_id"},
  {from:"List environments",to:"Get an environment",paramName:"environment_name",reason:"Get environment needs name"},
  {from:"List environments",to:"Delete an environment",paramName:"environment_name",reason:"Delete needs name"},
  {from:"List environments",to:"List environment secrets",paramName:"environment_name",reason:"Secrets need environment_name"},
  {from:"List environments",to:"List environment variables",paramName:"environment_name",reason:"Variables need environment_name"},
  {from:"Create or update an environment",to:"Create or update an environment secret",paramName:"environment_name",reason:"Secret needs environment_name"},
  {from:"Create or update an environment",to:"Create an environment variable",paramName:"environment_name",reason:"Variable needs environment_name"},
  {from:"List deploy keys",to:"Get a deploy key",paramName:"key_id",reason:"Get key needs key_id"},
  {from:"List deploy keys",to:"Delete a deploy key",paramName:"key_id",reason:"Delete needs key_id"},
  {from:"List repository webhooks",to:"Get a repository webhook",paramName:"hook_id",reason:"Get webhook needs hook_id"},
  {from:"List repository webhooks",to:"Delete a repository webhook",paramName:"hook_id",reason:"Delete needs hook_id"},
  {from:"List repository webhooks",to:"Update a repository webhook",paramName:"hook_id",reason:"Update needs hook_id"},
  {from:"List organization webhooks",to:"Get an organization webhook",paramName:"hook_id",reason:"Get webhook needs hook_id"},
  {from:"List organization webhooks",to:"Delete an organization webhook",paramName:"hook_id",reason:"Delete needs hook_id"},
  {from:"Search users",to:"Get a user",paramName:"username",reason:"Get user details needs username from search"},
  {from:"Search users",to:"List repositories for a user",paramName:"username",reason:"List repos needs username"},
  {from:"Get a user",to:"List repositories for a user",paramName:"username",reason:"List repos needs username"},
  {from:"List issue comments",to:"Get an issue comment",paramName:"comment_id",reason:"Get comment needs comment_id"},
  {from:"List issue comments",to:"Update an issue comment",paramName:"comment_id",reason:"Update needs comment_id"},
  {from:"List issue comments",to:"Delete an issue comment",paramName:"comment_id",reason:"Delete needs comment_id"},
  {from:"List review comments on a pull request",to:"Get a review comment for a pull request",paramName:"comment_id",reason:"Get comment needs comment_id"},
  {from:"List review comments on a pull request",to:"Delete a review comment for a pull request",paramName:"comment_id",reason:"Delete needs comment_id"},
  {from:"List review comments on a pull request",to:"Update a review comment for a pull request",paramName:"comment_id",reason:"Update needs comment_id"},
  {from:"List reviews for a pull request",to:"Get a review for a pull request",paramName:"review_id",reason:"Get review needs review_id"},
  {from:"List reviews for a pull request",to:"Submit a review for a pull request",paramName:"review_id",reason:"Submit needs review_id"},
  {from:"List reviews for a pull request",to:"Dismiss a review for a pull request",paramName:"review_id",reason:"Dismiss needs review_id"},
  {from:"List forks",to:"Sync a fork branch with the upstream repository",paramName:"branch",reason:"Sync needs branch name"},
  {from:"Create a fork",to:"Sync a fork branch with the upstream repository",paramName:"branch",reason:"Sync needs branch of the fork"},
  {from:"List repository rule suites",to:"Get a repository rule suite",paramName:"rule_suite_id",reason:"Get rule suite needs rule_suite_id"},
  {from:"Get all repository rulesets",to:"Get a repository ruleset",paramName:"ruleset_id",reason:"Get ruleset needs ruleset_id"},
  {from:"Get all repository rulesets",to:"Delete a repository ruleset",paramName:"ruleset_id",reason:"Delete needs ruleset_id"},
  {from:"Get all repository rulesets",to:"Update a repository ruleset",paramName:"ruleset_id",reason:"Update needs ruleset_id"},
  {from:"List code scanning alerts for a repository",to:"Get a code scanning alert",paramName:"alert_number",reason:"Get alert needs alert_number"},
  {from:"List code scanning alerts for a repository",to:"Update a code scanning alert",paramName:"alert_number",reason:"Update needs alert_number"},
  {from:"List code scanning analyses for a repository",to:"Get a code scanning analysis for a repository",paramName:"analysis_id",reason:"Get analysis needs analysis_id"},
  {from:"List code scanning analyses for a repository",to:"Delete a code scanning analysis from a repository",paramName:"analysis_id",reason:"Delete needs analysis_id"},
  {from:"List organization projects",to:"List project columns",paramName:"project_id",reason:"Columns need project_id"},
  {from:"List organization projects",to:"Delete a project",paramName:"project_id",reason:"Delete needs project_id"},
  {from:"Create an organization project",to:"List project columns",paramName:"project_id",reason:"Columns need project_id"},
  {from:"List project columns",to:"List project cards (Classic - Deprecated)",paramName:"column_id",reason:"Cards need column_id"},
  {from:"List project columns",to:"Create a project card",paramName:"column_id",reason:"Create card needs column_id"},
  {from:"List project cards (Classic - Deprecated)",to:"Get a project card",paramName:"card_id",reason:"Get card needs card_id"},
  {from:"Create a codespace in a repository",to:"Start a codespace for the authenticated user",paramName:"codespace_name",reason:"Start needs codespace_name"},
  {from:"Create a codespace in a repository",to:"Stop a codespace for the authenticated user",paramName:"codespace_name",reason:"Stop needs codespace_name"},
  {from:"List codespaces for the authenticated user",to:"Get a codespace for the authenticated user",paramName:"codespace_name",reason:"Get codespace needs codespace_name"},
  {from:"List codespaces for the authenticated user",to:"Delete a codespace for the authenticated user",paramName:"codespace_name",reason:"Delete needs codespace_name"},
  {from:"List codespaces for the authenticated user",to:"Start a codespace for the authenticated user",paramName:"codespace_name",reason:"Start needs codespace_name"},
  {from:"List codespaces for the authenticated user",to:"Stop a codespace for the authenticated user",paramName:"codespace_name",reason:"Stop needs codespace_name"},
  {from:"List codespaces for the authenticated user",to:"Export a codespace for the authenticated user",paramName:"codespace_name",reason:"Export needs codespace_name"},
  {from:"List codespaces for the authenticated user",to:"Update a codespace for the authenticated user",paramName:"codespace_name",reason:"Update needs codespace_name"},
  {from:"Create an issue",to:"Get an issue",paramName:"issue_number",reason:"Get issue needs issue_number from creation"},
  {from:"Create a pull request",to:"Get a pull request",paramName:"pull_number",reason:"Get PR needs pull_number from creation"},
  {from:"Create a blob",to:"Create a tree",paramName:"tree",reason:"Tree references blob SHA"},
  {from:"Create a tree",to:"Create a commit",paramName:"tree",reason:"Commit references tree SHA"},
  {from:"Create a commit",to:"Create a reference",paramName:"sha",reason:"Reference points to commit SHA"},
  {from:"Get a reference",to:"Update a reference",paramName:"sha",reason:"Update reference needs new SHA"},
  {from:"List matching references",to:"Delete a reference",paramName:"ref",reason:"Delete reference needs ref"},
  {from:"List self hosted runners for a repository",to:"Delete a self hosted runner from a repository",paramName:"runner_id",reason:"Delete needs runner_id"},
  {from:"List self hosted runners for an organization",to:"Delete a self hosted runner from an organization",paramName:"runner_id",reason:"Delete needs runner_id"},
  {from:"List packages for the authenticated user's namespace",to:"Delete a package for the authenticated user",paramName:"package_name",reason:"Delete needs package_name"},
  {from:"List packages for the authenticated user's namespace",to:"Restore a package for the authenticated user",paramName:"package_name",reason:"Restore needs package_name"},
  {from:"List owned package versions",to:"Delete a package version for the authenticated user",paramName:"package_version_id",reason:"Delete needs package_version_id"},
  {from:"List owned package versions",to:"Restore a package version for the authenticated user",paramName:"package_version_id",reason:"Restore needs package_version_id"},
  {from:"List organization members",to:"Get a user",paramName:"username",reason:"Get member details needs username"},
  {from:"List organization members",to:"Remove an organization member",paramName:"username",reason:"Remove needs username"},
];

function generateHTML(tools: ToolInfo[], edges: DependencyEdge[]): string {
  const googlesuperColor = "#378add";
  const githubColor = "#3b6d11";
  const googleCount = tools.filter(t => t.toolkit === "googlesuper").length;
  const githubCount = tools.filter(t => t.toolkit === "github").length;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Tool Dependency Graph</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;background:#0f1117;color:#e2e8f0;height:100vh;display:flex;flex-direction:column;overflow:hidden}
#header{display:flex;align-items:center;gap:12px;padding:12px 20px;background:#1a1d27;border-bottom:1px solid #2d3148;flex-wrap:wrap}
#header h1{font-size:15px;font-weight:600}
.badge{padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600}
.bg{background:#1e3a8a;color:#93c5fd}
.bg2{background:#166534;color:#86efac}
.stat{margin-left:auto;font-size:12px;color:#64748b}
#controls{display:flex;gap:8px;align-items:center;padding:8px 20px;background:#1a1d27;border-bottom:1px solid #2d3148;flex-wrap:wrap}
#search{font-size:13px;padding:5px 10px;border:1px solid #3b4268;border-radius:6px;background:#0f1117;color:#e2e8f0;width:220px}
.fBtn{font-size:12px;padding:4px 10px;border:1px solid #3b4268;border-radius:6px;background:transparent;color:#94a3b8;cursor:pointer}
.fBtn.active,.fBtn:hover{background:#6366f1;color:#fff;border-color:#6366f1}
#wrap{position:relative;flex:1;overflow:hidden}
canvas{display:block;cursor:grab}
canvas.dragging{cursor:grabbing}
#tooltip{position:absolute;background:#1e2130;border:1px solid #3b4268;border-radius:8px;padding:10px 13px;max-width:300px;font-size:12px;pointer-events:none;display:none;z-index:10;box-shadow:0 4px 20px rgba(0,0,0,.4)}
.tname{font-weight:600;font-size:13px;color:#93c5fd;margin-bottom:4px;word-break:break-word}
.tdesc{color:#94a3b8;line-height:1.5;margin-bottom:5px}
.tlinks{font-size:11px;color:#64748b;line-height:1.7}
#legend{position:absolute;bottom:12px;left:14px;font-size:11px;color:#64748b;line-height:2}
.ledge{display:flex;align-items:center;gap:6px}
.ldot{width:9px;height:9px;border-radius:50%;flex-shrink:0}
#hint{position:absolute;bottom:12px;right:14px;font-size:11px;color:#3b4268;text-align:right;line-height:1.7}
</style>
</head>
<body>
<div id="header">
  <h1>🔗 Tool Dependency Graph</h1>
  <span class="badge bg">● Google Super (${googleCount})</span>
  <span class="badge bg2">● GitHub (${githubCount})</span>
  <span class="stat">${tools.length} tools · ${edges.length} dependency edges</span>
</div>
<div id="controls">
  <input id="search" placeholder="Search tools..." oninput="filterNodes()">
  <button class="fBtn active" onclick="setFilter('all',this)">All</button>
  <button class="fBtn" onclick="setFilter('googlesuper',this)">Google only</button>
  <button class="fBtn" onclick="setFilter('github',this)">GitHub only</button>
  <button class="fBtn" onclick="setFilter('connected',this)">Has dependencies</button>
  <button class="fBtn" onclick="resetView()">Reset view</button>
</div>
<div id="wrap">
  <canvas id="c"></canvas>
  <div id="tooltip"><div class="tname" id="tt-name"></div><div class="tdesc" id="tt-desc"></div><div class="tlinks" id="tt-links"></div></div>
  <div id="legend">
    <div class="ledge"><span class="ldot" style="background:${googlesuperColor}"></span>Google Super</div>
    <div class="ledge"><span class="ldot" style="background:${githubColor}"></span>GitHub</div>
    <div class="ledge"><span style="display:inline-block;width:18px;height:2px;background:#ba7517;border-radius:1px;vertical-align:middle"></span> Dependency edge</div>
  </div>
  <div id="hint">Scroll to zoom · Drag to pan<br>Hover node to highlight · Drag nodes to arrange</div>
</div>
<script>
const TOOLS = ${JSON.stringify(tools.map(t => ({n:t.name,t:t.toolkit,d:t.description.slice(0,120)})))};
const EDGES = ${JSON.stringify(edges)};
const nodeMap = {};
TOOLS.forEach(t => nodeMap[t.n] = t);
const edgeIdx = {};
EDGES.forEach(e => {
  if(!edgeIdx[e.from]) edgeIdx[e.from]={out:[],in:[]};
  if(!edgeIdx[e.to]) edgeIdx[e.to]={out:[],in:[]};
  edgeIdx[e.from].out.push(e);
  edgeIdx[e.to].in.push(e);
});

const canvas=document.getElementById('c');
const ctx=canvas.getContext('2d');
const wrap=document.getElementById('wrap');
let nodes=[],zoom=1,panX=0,panY=0,drag=null,hovered=null,activeFilter='all',searchTerm='';

function resize(){canvas.width=wrap.clientWidth;canvas.height=wrap.clientHeight;draw();}

function filterNode(name){
  const t=nodeMap[name]?.t||'github';
  if(searchTerm&&!name.toLowerCase().includes(searchTerm)) return false;
  if(activeFilter==='googlesuper'&&t!=='googlesuper') return false;
  if(activeFilter==='github'&&t!=='github') return false;
  if(activeFilter==='connected'){
    const connected=new Set();
    EDGES.forEach(e=>{connected.add(e.from);connected.add(e.to);});
    if(!connected.has(name)) return false;
  }
  return true;
}

function layoutNodes(){
  const connected=new Set();
  EDGES.forEach(e=>{connected.add(e.from);connected.add(e.to);});
  const vis=TOOLS.filter(t=>filterNode(t.n));
  const R=Math.min(canvas.width,canvas.height)*0.36;
  const cx=canvas.width/2,cy=canvas.height/2;
  nodes=vis.map((t,i)=>{
    const ang=(i/vis.length)*2*Math.PI-Math.PI/2;
    const r=R*(0.5+0.5*Math.random());
    return {name:t.n,t:t.t,x:cx+Math.cos(ang)*r+(Math.random()-.5)*50,y:cy+Math.sin(ang)*r+(Math.random()-.5)*50,vx:0,vy:0};
  });
  forceLayout(100);
}

function forceLayout(iters){
  const idx={};
  nodes.forEach(n=>idx[n.name]=n);
  for(let it=0;it<iters;it++){
    for(let i=0;i<nodes.length;i++) for(let j=i+1;j<nodes.length;j++){
      const a=nodes[i],b=nodes[j];
      const dx=a.x-b.x,dy=a.y-b.y,d=Math.sqrt(dx*dx+dy*dy)||1;
      const f=2500/(d*d);
      a.vx+=dx/d*f;a.vy+=dy/d*f;b.vx-=dx/d*f;b.vy-=dy/d*f;
    }
    EDGES.forEach(e=>{
      const a=idx[e.from],b=idx[e.to];
      if(!a||!b) return;
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.sqrt(dx*dx+dy*dy)||1;
      const f=(d-90)*0.12;
      a.vx+=dx/d*f;a.vy+=dy/d*f;b.vx-=dx/d*f;b.vy-=dy/d*f;
    });
    nodes.forEach(n=>{n.x+=n.vx*.03;n.y+=n.vy*.03;n.vx*=.75;n.vy*=.75;});
  }
}

function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.translate(panX,panY);
  ctx.scale(zoom,zoom);
  const idx={};
  nodes.forEach(n=>idx[n.name]=n);

  EDGES.forEach(e=>{
    const a=idx[e.from],b=idx[e.to];
    if(!a||!b) return;
    const hi=hovered&&(hovered.name===e.from||hovered.name===e.to);
    ctx.beginPath();
    ctx.moveTo(a.x,a.y);
    ctx.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-25,b.x,b.y);
    ctx.strokeStyle=hi?'rgba(186,117,23,0.9)':'rgba(186,117,23,0.25)';
    ctx.lineWidth=hi?1.8:0.6;
    ctx.stroke();
    if(hi){
      const t2=0.85,mx=(a.x+b.x)/2,my=(a.y+b.y)/2-25;
      const qx=(1-t2)*(1-t2)*a.x+2*(1-t2)*t2*mx+t2*t2*b.x;
      const qy=(1-t2)*(1-t2)*a.y+2*(1-t2)*t2*my+t2*t2*b.y;
      const ang=Math.atan2(b.y-qy,b.x-qx);
      ctx.save();ctx.translate(b.x,b.y);ctx.rotate(ang);
      ctx.beginPath();ctx.moveTo(-8,-4);ctx.lineTo(0,0);ctx.lineTo(-8,4);
      ctx.strokeStyle='rgba(186,117,23,0.9)';ctx.lineWidth=1.5;ctx.stroke();
      ctx.restore();
    }
  });

  nodes.forEach(n=>{
    const isHov=hovered?.name===n.name;
    const isConn=hovered&&((edgeIdx[hovered.name]?.out||[]).some(e=>e.to===n.name)||(edgeIdx[hovered.name]?.in||[]).some(e=>e.from===n.name));
    const dim=hovered&&!isHov&&!isConn;
    const r=isHov?7:isConn?5.5:4;
    const baseColor=n.t==='googlesuper'?'#378add':'#3b6d11';
    const hiColor=n.t==='googlesuper'?'#93c5fd':'#86efac';
    ctx.globalAlpha=dim?0.15:1;
    ctx.beginPath();ctx.arc(n.x,n.y,r,0,Math.PI*2);
    ctx.fillStyle=isHov?hiColor:isConn?baseColor:baseColor;
    ctx.globalAlpha=dim?0.1:isHov?1:isConn?0.9:0.6;
    ctx.fill();
    if(isHov){
      ctx.beginPath();ctx.arc(n.x,n.y,r+3,0,Math.PI*2);
      ctx.strokeStyle=hiColor;ctx.lineWidth=1.5;ctx.globalAlpha=0.6;ctx.stroke();
    }
    ctx.globalAlpha=1;
    if(isHov||isConn||zoom>1.5){
      ctx.font=(Math.max(9,10*zoom))+'px system-ui,sans-serif';
      ctx.fillStyle=isHov?'#fff':'rgba(200,200,200,0.8)';
      ctx.textAlign='center';
      const lbl=n.name.length>24?n.name.slice(0,22)+'…':n.name;
      ctx.fillText(lbl,n.x,n.y-9);
    }
  });
  ctx.restore();
}

function toCanvas(cx,cy){return{x:(cx-panX)/zoom,y:(cy-panY)/zoom};}
function nodeAt(x,y){return nodes.find(n=>Math.hypot(n.x-x,n.y-y)<10);}

canvas.addEventListener('mousedown',e=>{
  const {x,y}=toCanvas(e.offsetX,e.offsetY);
  const n=nodeAt(x,y);
  if(n){drag={node:n,ox:x-n.x,oy:y-n.y};canvas.classList.add('dragging');}
  else{drag={pan:true,sx:e.offsetX-panX,sy:e.offsetY-panY};canvas.classList.add('dragging');}
});
canvas.addEventListener('mousemove',e=>{
  const {x,y}=toCanvas(e.offsetX,e.offsetY);
  if(drag){
    if(drag.node){drag.node.x=x-drag.ox;drag.node.y=y-drag.oy;}
    else{panX=e.offsetX-drag.sx;panY=e.offsetY-drag.sy;}
    draw();return;
  }
  const n=nodeAt(x,y);
  if(n!==hovered){
    hovered=n;
    const tt=document.getElementById('tooltip');
    if(n){
      document.getElementById('tt-name').textContent=n.name;
      const out=(edgeIdx[n.name]?.out||[]).length,inn=(edgeIdx[n.name]?.in||[]).length;
      document.getElementById('tt-desc').textContent='Toolkit: '+n.t+' · provides to '+out+' tools · needs '+inn+' tools';
      const lines=[];
      (edgeIdx[n.name]?.out||[]).slice(0,4).forEach(e=>lines.push('→ '+e.to+' ('+e.paramName+')'));
      (edgeIdx[n.name]?.in||[]).slice(0,4).forEach(e=>lines.push('← '+e.from+' ('+e.paramName+')'));
      document.getElementById('tt-links').innerHTML=lines.join('<br>');
      tt.style.display='block';
    } else tt.style.display='none';
    draw();
  }
  if(n){
    const tt=document.getElementById('tooltip');
    const bx=wrap.getBoundingClientRect();
    let tx=e.clientX-bx.left+16,ty=e.clientY-bx.top+16;
    if(tx+310>wrap.clientWidth) tx=e.clientX-bx.left-320;
    if(ty+150>wrap.clientHeight) ty=e.clientY-bx.top-160;
    tt.style.left=tx+'px';tt.style.top=ty+'px';
  }
});
canvas.addEventListener('mouseup',()=>{drag=null;canvas.classList.remove('dragging');});
canvas.addEventListener('mouseleave',()=>{drag=null;hovered=null;document.getElementById('tooltip').style.display='none';draw();});
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const f=e.deltaY<0?1.12:0.89;
  panX=e.offsetX-(e.offsetX-panX)*f;panY=e.offsetY-(e.offsetY-panY)*f;
  zoom=Math.max(0.15,Math.min(6,zoom*f));draw();
},{passive:false});

function setFilter(f,btn){
  activeFilter=f;
  document.querySelectorAll('.fBtn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  layoutNodes();draw();
}
function filterNodes(){searchTerm=document.getElementById('search').value.toLowerCase();layoutNodes();draw();}
function resetView(){panX=0;panY=0;zoom=1;layoutNodes();draw();}
window.addEventListener('resize',()=>{resize();layoutNodes();draw();});
resize();layoutNodes();draw();
</script>
</body>
</html>`;
}

async function main() {
  console.log("=== Tool Dependency Graph Builder ===\n");
  const [googleTools, githubTools] = await Promise.all([fetchTools("googlesuper"), fetchTools("github")]);
  const allTools: ToolInfo[] = [
    ...googleTools.map(t => extractToolInfo(t, "googlesuper")),
    ...githubTools.map(t => extractToolInfo(t, "github")),
  ];
  console.log(`\nTotal tools: ${allTools.length}`);
  await writeFile("tools_raw.json", JSON.stringify({ googlesuper: googleTools, github: githubTools }, null, 2), "utf-8");
  await writeFile("tools_info.json", JSON.stringify(allTools, null, 2), "utf-8");
  await writeFile("dependencies.json", JSON.stringify(HARDCODED_EDGES, null, 2), "utf-8");
  console.log(`Using ${HARDCODED_EDGES.length} pre-analyzed dependency edges.`);
  const html = generateHTML(allTools, HARDCODED_EDGES);
  await writeFile("graph.html", html, "utf-8");
  console.log("\n✅ Done! Open graph.html in your browser to see the dependency graph.");
}

main().catch(console.error);