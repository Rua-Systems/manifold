<script lang="ts">
	import RecordStrip from '#lib/components/RecordStrip/RecordStrip.svelte';
	import type { SubmitFunction } from '$app/forms';
	import { enhance } from '#lib/utils/enhance.ts';
	import { beforeNavigate, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import Dialog from '#lib/components/Dialog/Dialog.svelte';
	import TrashIcon from '#lib/components/icons/TrashIcon.svelte';
	import FilePicker from '#lib/modules/files/components/FilePicker.svelte';
	import { SIDEBAR_DEPENDENCY } from '#lib/modules/registry.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { getNotifications } from '#lib/state/notifications.svelte.ts';
	import { actionMessage, postAction } from '#lib/utils/actions.ts';
	import { formatMegabytes } from '#lib/utils/format.ts';
	import { localizedHref } from '#lib/utils/navigation.ts';
	import { relativeTime } from '#lib/utils/time.ts';
	import { pageTitle } from '#lib/utils/title.ts';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import History from '@lucide/svelte/icons/history';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import Minimize2 from '@lucide/svelte/icons/minimize-2';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import { emptyNoteContent, isEmptyNoteContent } from '../content';
	import {
		NoteDraft,
		type SaveRequest,
		type SaveResponse,
		type SaveStatus
	} from '../draft.svelte';
	import { NEW_NOTE_ID, NOTE_DEPENDENCY } from '../paths';
	import type {
		AttachedFile,
		NoteDetail,
		NoteEditorHost,
		NoteFolderPath,
		NotePreview,
		NoteRevisionSummary
	} from '../types';
	import NoteEditor from './NoteEditor.svelte';

	interface Props {
		/** Null for a note that is not saved yet. */
		note: NoteDetail | null;
		revisions: NoteRevisionSummary[];
		/** A revision shown read-only instead of the editor. */
		preview: NotePreview | null;
		uploadMaxBytes: number;
		/** Called once the first save has created the note. */
		oncreated?: (id: string) => Promise<void>;
		/** The folders from the top down to the note's folder, for the links back. */
		path?: NoteFolderPath;
		/** The folder a new note is created in, null for the top level. */
		newNoteFolderId?: string | null;
		/** Set when the editor is shown outside the note page; it then never navigates. */
		host?: NoteEditorHost;
		/** More buttons for the bar, such as sharing; hidden in focus mode. */
		tools?: Snippet;
		/** Rendered below the editor. */
		children?: Snippet;
	}

	let {
		note,
		revisions,
		preview,
		uploadMaxBytes,
		oncreated,
		path = [],
		newNoteFolderId = null,
		host,
		tools,
		children
	}: Props = $props();

	const STATUSES: SaveStatus[] = ['idle', 'saved', 'unsaved', 'saving', 'failed', 'conflict'];

	const STATUS_LABELS: Record<SaveStatus, () => string> = {
		idle: () => '',
		saved: m.notes_status_saved,
		unsaved: m.notes_status_unsaved,
		saving: m.notes_status_saving,
		failed: m.notes_status_failed,
		conflict: m.notes_status_conflict
	};

	const ACTOR_LABELS: Record<NoteRevisionSummary['actorType'], () => string> = {
		owner: m.notes_actor_owner,
		api_key: m.notes_actor_api_key,
		note_token: m.notes_actor_note_token,
		system: m.notes_actor_system
	};

	const notifications = getNotifications();

	const draft = untrack(
		() =>
			new NoteDraft(
				{
					id: note?.id ?? null,
					title: note?.title ?? '',
					content: note?.content ?? emptyNoteContent(),
					version: note?.version ?? null
				},
				{
					send,
					onsaved,
					onfailed: (message) => notifications.fault(message || m.notes_save_failed())
				}
			)
	);

	/** Bumped to rebuild the editor from `draft.content` after the server state replaced it. */
	let generation = $state(0);
	let historyOpen = $state(false);

	/** Saved notes open for reading; new or empty ones for writing, as they hold nothing to read. */
	let editing = $state(
		untrack(
			() => note === null || (note.title.trim() === '' && isEmptyNoteContent(note.content))
		)
	);

	/**
	 * The note alone over the whole screen, to read or write. The map's panel does not offer it.
	 */
	let focused = $state(false);

	const displayTitle = $derived(draft.title || m.notes_untitled());

	function actionUrl(id: string | null, action: string): string {
		return `${localizedHref(`/notes/${id ?? NEW_NOTE_ID}`)}?/${action}`;
	}

	async function send(request: SaveRequest): Promise<SaveResponse> {
		const fields: Record<string, string> = {
			title: request.title,
			content: JSON.stringify(request.content)
		};
		if (request.version !== null) {
			fields.version = String(request.version);
		}
		if (request.id === null && newNoteFolderId !== null) {
			fields.folder = newNoteFolderId;
		}

		const result = await postAction(
			actionUrl(request.id, request.id === null ? 'create' : 'save'),
			fields
		);
		if (result.type === 'success' && typeof result.data?.id === 'string') {
			return { kind: 'saved', id: result.data.id, version: Number(result.data.version) };
		}
		if (result.type === 'failure' && result.data?.conflict === true) {
			return { kind: 'conflict', currentVersion: Number(result.data.currentVersion) };
		}
		return { kind: 'failed', message: actionMessage(result, m.notes_save_failed()) };
	}

	// What follows a save runs one after another: an invalidation that starts while the move to a
	// new note's address is still loading would cancel that move and keep the page at /notes/new.
	let afterSave: Promise<void> = Promise.resolve();

	function onsaved(request: SaveRequest, saved: { id: string }): void {
		const next = async (): Promise<void> => {
			if (request.id === null) {
				await oncreated?.(saved.id);
			}
			// The sidebar lists notes by title and last change.
			await invalidate(SIDEBAR_DEPENDENCY);
		};
		afterSave = afterSave.then(next, next);
	}

	function isAttachedFile(value: unknown): value is AttachedFile {
		return (
			typeof value === 'object' &&
			value !== null &&
			'src' in value &&
			typeof value.src === 'string' &&
			'name' in value &&
			'sizeBytes' in value &&
			'mimeType' in value
		);
	}

	async function upload(file: File): Promise<AttachedFile | null> {
		if (file.size > uploadMaxBytes) {
			notifications.fault(
				m.validation_file_too_large({ max: formatMegabytes(uploadMaxBytes) })
			);
			return null;
		}
		try {
			const result = await postAction(actionUrl(draft.id, 'upload'), { file });
			if (result.type === 'success' && isAttachedFile(result.data?.file)) {
				return result.data.file;
			}
			notifications.fault(actionMessage(result, m.notes_upload_failed()));
		} catch {
			notifications.fault(m.notes_upload_failed());
		}
		return null;
	}

	let pickerOpen = $state(false);
	/** Puts the chosen file into the editor that asked for it. */
	let insertPicked: ((file: AttachedFile) => void) | null = null;

	function pickFile(insert: (file: AttachedFile) => void): void {
		insertPicked = insert;
		pickerOpen = true;
	}

	function onPicked(file: AttachedFile): void {
		pickerOpen = false;
		insertPicked?.(file);
		insertPicked = null;
	}

	// A restored revision or a write from elsewhere arrives through `note`; it replaces the draft
	// only when no local change would be lost. Before rendering, so the editor is built once.
	$effect.pre(() => {
		if (note === null) {
			return;
		}
		const state = {
			id: note.id,
			title: note.title,
			content: note.content,
			version: note.version
		};
		untrack(() => {
			if (draft.adopt(state)) {
				generation += 1;
			}
		});
	});

	beforeNavigate(({ shallow, type }) => {
		if (shallow && type === 'goto') return;

		void draft.flush();
	});

	// Closing the map's panel, or another note taking this one's place, saves what is pending.
	onDestroy(() => {
		void draft.flush();
	});

	function onVisibilityChange(): void {
		if (document.visibilityState === 'hidden') {
			void draft.flush();
		}
	}

	async function toggleEditing(): Promise<void> {
		if (!editing) {
			editing = true;
			return;
		}
		editing = false;
		await draft.flush();
	}

	function onKeydown(event: KeyboardEvent): void {
		// Ctrl+S saves at once instead of offering to save the page as a file. Ctrl+Shift+S stays
		// the editor's strikethrough.
		const modifier = event.ctrlKey || event.metaKey;
		if (modifier && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 's') {
			event.preventDefault();
			void draft.flush();
			return;
		}
		// ProseMirror marks every Escape in the text as handled, so `defaultPrevented` cannot tell
		// whether something else used it; the link form stops its own Escape instead. An Escape
		// that ends an input method composition stays with the composition.
		if (event.key === 'Escape' && focused && !event.isComposing) {
			focused = false;
		}
	}

	/** Loads the note again through the host, or by rerunning the page's `load`. */
	async function refresh(revision: number | null): Promise<void> {
		if (host !== undefined) {
			await host.load(revision);
			return;
		}
		await invalidate(NOTE_DEPENDENCY);
	}

	async function reload(): Promise<void> {
		await refresh(null);
		if (note !== null) {
			draft.reset({
				id: note.id,
				title: note.title,
				content: note.content,
				version: note.version
			});
			generation += 1;
		}
	}

	function openHistory(): void {
		historyOpen = true;
		void refresh(preview?.version ?? null);
	}

	/** In a host, revision links load in place instead of navigating. */
	function showRevision(event: MouseEvent, revision: number | null): void {
		historyOpen = false;
		if (host !== undefined) {
			event.preventDefault();
			void host.load(revision);
		}
	}

	const trashAfterSave: SubmitFunction = async () => {
		await draft.flush();
		draft.close();
		return async ({ result, update }) => {
			if (result.type === 'redirect') {
				notifications.confirm(m.notes_trashed());
				if (host !== undefined) {
					host.ontrashed();
					return;
				}
			}
			await update();
		};
	};

	const restoreAfterSave: SubmitFunction = async () => {
		await draft.flush();
		return async ({ result, update }) => {
			if (result.type === 'redirect') {
				notifications.confirm(m.notes_revision_restored());
				if (host !== undefined) {
					await host.load(null);
					return;
				}
			}
			await update();
		};
	};
</script>

<svelte:head>
	{#if host === undefined}
		<title>{pageTitle(page.data.organizationName, displayTitle)}</title>
		<meta name="description" content={m.notes_meta_description()} />
	{/if}
</svelte:head>

<svelte:document onvisibilitychange={onVisibilityChange}></svelte:document>
<svelte:window onkeydown={onKeydown} />

<article class="note-page" class:embedded={host !== undefined} class:focused>
	<header class="bar">
		{#if host === undefined && !focused}
			{#if path.length === 0}
				<a class="back" href={localizedHref('/notes')}>{m.notes_all()}</a>
			{:else}
				<nav class="crumbs" aria-label={m.notes_folder_path()}>
					<a href={localizedHref('/notes')}>{m.notes_title()}</a>
					{#each path as crumb (crumb.id)}
						<ChevronRight size={13} aria-hidden="true" />
						<a href={localizedHref(`/notes?folder=${crumb.id}`)}>{crumb.name}</a>
					{/each}
				</nav>
			{/if}
		{/if}
		<div class="tools">
			<p class="status" role="status">
				{#each STATUSES as status (status)}
					<span class="sizer" aria-hidden="true">{STATUS_LABELS[status]()}</span>
				{/each}
				<span class="current {draft.status}">{STATUS_LABELS[draft.status]()}</span>
			</p>
			{#if preview === null && host === undefined}
				<button
					type="button"
					class="tool"
					class:active={focused}
					aria-label={m.notes_focus()}
					aria-pressed={focused}
					title={m.notes_focus()}
					onclick={() => (focused = !focused)}
				>
					{#if focused}
						<Minimize2 size={18} />
					{:else}
						<Maximize2 size={18} />
					{/if}
				</button>
			{/if}
			<!-- Edit stays in focus mode, so reading and writing switch without leaving it. -->
			{#if preview === null}
				<button
					type="button"
					class="tool"
					class:active={editing}
					aria-label={m.notes_edit()}
					aria-pressed={editing}
					title={m.notes_edit()}
					onclick={toggleEditing}
				>
					<Pencil size={18} />
				</button>
			{/if}
			{#if !focused}
				{@render tools?.()}
				<button
					type="button"
					class="tool"
					aria-label={m.notes_history()}
					title={m.notes_history()}
					disabled={draft.id === null}
					onclick={openHistory}
				>
					<History size={18} />
				</button>
				<form
					method="POST"
					action={actionUrl(draft.id, 'trash')}
					use:enhance={trashAfterSave}
				>
					<button
						type="submit"
						class="tool danger"
						aria-label={m.notes_trash_action()}
						title={m.notes_trash_action()}
						disabled={draft.id === null}
					>
						<TrashIcon />
					</button>
				</form>
			{/if}
		</div>
	</header>

	{#if preview === null && !editing}
		<h1 class="title" class:untitled={draft.title === ''}>{displayTitle}</h1>
		{#if note !== null && host === undefined}
			<!-- What never changes about the note; its version and last change are in the history. -->
			<p class="record"><RecordStrip id={note.id} createdAt={note.createdAt} /></p>
		{/if}
	{:else}
		<h1 class="visually-hidden">{displayTitle}</h1>
	{/if}

	{#if preview}
		<div class="preview-bar">
			<p>{m.notes_preview_notice({ version: preview.version })}</p>
			<div class="preview-actions">
				<a
					class="quiet"
					href={localizedHref(`/notes/${draft.id}`)}
					onclick={(event) => showRevision(event, null)}
				>
					{m.notes_preview_back()}
				</a>
				<form
					method="POST"
					action={actionUrl(draft.id, 'restoreRevision')}
					use:enhance={restoreAfterSave}
				>
					<input type="hidden" name="revision" value={preview.version} />
					<button type="submit" class="primary">{m.notes_restore_revision()}</button>
				</form>
			</div>
		</div>
		<p class="title preview-title">{preview.title || m.notes_untitled()}</p>
		{#key preview.version}
			<NoteEditor
				content={preview.content}
				editable={false}
				label={m.notes_content_label()}
				previewFileLinks
			/>
		{/key}
	{:else}
		{#if editing}
			<label class="visually-hidden" for="noteTitle">{m.notes_title_label()}</label>
			<input
				id="noteTitle"
				class="title"
				type="text"
				maxlength="200"
				autocomplete="off"
				placeholder={m.notes_untitled()}
				value={draft.title}
				oninput={(event) => draft.edit({ title: event.currentTarget.value })}
				onblur={() => draft.flush()}
			/>
		{/if}
		{#key generation}
			<NoteEditor
				content={draft.content}
				editable={editing}
				label={m.notes_content_label()}
				onchange={(content) => draft.edit({ content })}
				onblur={() => draft.flush()}
				onupload={upload}
				onpickfile={pickFile}
				previewFileLinks
			/>
		{/key}
	{/if}
	{#if !focused}
		{@render children?.()}
	{/if}
</article>

{#if draft.status === 'conflict'}
	<div class="conflict" role="alert">
		<p>{m.notes_conflict()}</p>
		<div class="conflict-actions">
			<button type="button" class="quiet" onclick={reload}>
				{m.notes_conflict_reload()}
			</button>
			<button type="button" class="primary" onclick={() => draft.keepMine()}>
				{m.notes_conflict_keep()}
			</button>
		</div>
	</div>
{/if}

<Dialog bind:open={pickerOpen} id="notePickFile" title={m.editor_pick_file()}>
	<FilePicker onpick={onPicked} />
</Dialog>
<Dialog bind:open={historyOpen} id="noteHistory" title={m.notes_history()}>
	{#if revisions.length === 0}
		<p class="history-empty">{m.notes_history_empty()}</p>
	{:else}
		<ol class="revisions">
			{#each revisions as revision (revision.version)}
				<li>
					<a
						href={localizedHref(`/notes/${draft.id}?revision=${revision.version}`)}
						aria-current={preview?.version === revision.version ? 'true' : undefined}
						onclick={(event) => showRevision(event, revision.version)}
					>
						<span class="version">
							{m.notes_history_version({ version: revision.version })}
						</span>
						<span class="meta">
							{ACTOR_LABELS[revision.actorType]()} ·
							<time datetime={revision.updatedAt.toISOString()}>
								{relativeTime(revision.updatedAt, getLocale())}
							</time>
						</span>
					</a>
				</li>
			{/each}
		</ol>
	{/if}
</Dialog>

<style lang="scss">
	@use '../../../../styles/colors' as clr;
	@use '../../../../styles/forms' as forms;
	@use '../../../../styles/variables' as vars;

	.note-page {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 1rem;
		width: 100%;
		max-width: 56rem;
		margin-inline: auto;
		padding: clamp(4.5rem, 10vw, 5.5rem) clamp(1.2rem, 4vw, 2rem) clamp(2.5rem, 6vw, 4rem);

		// The top bar already clears the account button on phones.
		@media (max-width: vars.$mobileMax) {
			padding: 1rem calc(1.1rem + env(safe-area-inset-right))
				calc(2.5rem + env(safe-area-inset-bottom)) calc(1.1rem + env(safe-area-inset-left));
		}

		// Inside a panel, which has its own margins.
		&.embedded {
			max-width: none;
			padding: 0;
		}

		// Focus mode: the note over the whole screen, above the sidebar and the account button,
		// with the app blurred behind it. The text keeps the width of the note page.
		&.focused {
			position: fixed;
			inset: 0;
			z-index: vars.$zIndexFocus;
			max-width: none;
			margin: 0;
			padding: calc(1.5rem + env(safe-area-inset-top)) max(1.1rem, calc((100% - 52rem) / 2))
				calc(4rem + env(safe-area-inset-bottom));
			overflow-y: auto;
			overscroll-behavior: contain;
			background-color: clr.$scrimStrongColor;
			backdrop-filter: blur(16px);
		}
	}

	// On narrow screens the tools move under the link back rather than widen the page.
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1rem;

		> .back {
			@include forms.mutedLink;
		}

		> .crumbs {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.15rem;
			min-width: 0;
			color: clr.$textMutedColor;

			> a {
				@include forms.mutedLink;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}
		}

		// The buttons wrap onto a second row on a phone rather than run off its edge.
		> .tools {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			justify-content: flex-end;
			gap: 0.3rem;
			min-width: 0;
			margin-left: auto;
		}
	}

	// Every label sits in the same cell, so the widest one sets the width and nothing moves.
	.record {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 1.2rem;
		margin-top: -0.4rem;
		font-size: vars.$fontSizeXs;
		letter-spacing: vars.$trackingSlight;
		color: clr.$textMutedColor;
	}

	.status {
		display: grid;
		margin-right: 0.5rem;
		font-size: vars.$fontSize2xs;
		letter-spacing: vars.$trackingWider;
		text-align: right;
		text-transform: uppercase;
		white-space: nowrap;
		color: clr.$textMutedColor;

		> span {
			grid-area: 1 / 1;
		}

		> .sizer {
			visibility: hidden;
		}

		> .failed,
		> .conflict {
			color: clr.$errorColor;
		}
	}

	.tool {
		@include forms.framedToolButton;

		&.danger:hover:not(:disabled) {
			color: clr.$errorColor;
			@include forms.frostedBacking;
		}

		&.active {
			@include forms.toolButtonActive;
		}
	}

	.title {
		width: 100%;
		padding: 0.3rem 0;
		font: inherit;
		font-size: vars.$fontSizePageTitle;
		font-weight: 700;
		line-height: 1.2;
		letter-spacing: vars.$trackingTight;
		color: clr.$textPrimaryColor;
		background-color: transparent;
		border: 0;
		border-bottom: 1px solid transparent;
		overflow-wrap: anywhere;

		&::placeholder {
			color: clr.$textMutedColor;
		}

		&:focus {
			outline: none;
			border-bottom-color: clr.$accentMutedColor;
		}

		&.untitled {
			color: clr.$textMutedColor;
		}
	}

	.preview-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1rem;
		padding: 0.6rem 0.9rem;
		background-color: clr.$accentWashColor;
		border: 1px solid clr.$accentMutedColor;
		border-radius: vars.$radius;

		> p {
			font-size: vars.$fontSizeMd;
			color: clr.$textPrimaryColor;
		}

		> .preview-actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.8rem;
		}
	}

	.primary {
		@include forms.primaryButton;
	}

	.quiet {
		@include forms.quietButton;
		text-decoration: none;
	}

	.conflict {
		position: fixed;
		right: max(1rem, env(safe-area-inset-right));
		bottom: max(1rem, env(safe-area-inset-bottom));
		left: max(1rem, env(safe-area-inset-left));
		// Above focus mode, which would otherwise hide it.
		z-index: vars.$zIndexAboveFocus;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1rem;
		max-width: 40rem;
		margin-inline: auto;
		padding: 0.8rem 1rem;
		background-color: clr.$panelColor;
		border: 1px solid clr.$errorColor;
		border-radius: vars.$radius;
		box-shadow: vars.$shadowMedium;
		backdrop-filter: blur(10px);

		> p {
			font-size: vars.$fontSizeMd;
			color: clr.$textPrimaryColor;
		}

		> .conflict-actions {
			display: flex;
			align-items: center;
			gap: 1rem;
		}
	}

	.history-empty {
		font-size: vars.$fontSizeMd;
	}

	.revisions {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		margin: 0;
		padding: 0;
		list-style: none;

		> li > a {
			display: flex;
			flex-direction: column;
			gap: 0.1rem;
			min-height: vars.$touchTarget;
			padding: 0.5rem 0.7rem;
			text-decoration: none;
			border: 1px solid clr.$borderSubtleColor;
			border-radius: vars.$radius;

			&:hover,
			&[aria-current='true'] {
				border-color: clr.$accentColor;
				background-color: clr.$accentWashColor;
			}

			> .version {
				font-size: vars.$fontSizeMd;
				color: clr.$textPrimaryColor;
			}

			> .meta {
				font-size: vars.$fontSizeXs;
				color: clr.$textMutedColor;
			}
		}
	}
</style>
