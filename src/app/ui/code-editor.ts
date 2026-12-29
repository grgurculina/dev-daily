import { Component, ElementRef, OnDestroy, afterNextRender, effect, input, output, untracked, viewChild } from '@angular/core';
import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { indentWithTab } from '@codemirror/commands';
import { javascript, typescriptLanguage } from '@codemirror/lang-javascript';
import { MSSQL, SQLDialect, sql } from '@codemirror/lang-sql';
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { ruby } from '@codemirror/legacy-modes/mode/ruby'; // close enough to Terraform's HCL
import { yaml } from '@codemirror/legacy-modes/mode/yaml';
import { EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { minimalSetup } from 'codemirror';
import type { Track } from '../../../shared/model';
import { EXTRA_COMPLETIONS, schemaFrom } from './completions';

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier, tags.operatorKeyword], color: 'var(--code-keyword)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: 'var(--code-number)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [tags.typeName, tags.className], color: 'var(--code-type)' },
]);

/** SQL Server names ignore case, so suggested names such as PolicyId need no quotes. */
const TSQL = SQLDialect.define({ ...MSSQL.spec, caseInsensitiveIdentifiers: true });
const INFRASTRUCTURE = /terraform|ci\/cd|docker|kubernetes|bicep|pipeline/i;

/** The language for a task, with completion for its own tables, words and common APIs. */
function languageFor(track: Track, subject: string, setup: string): Extension {
  if (track === 'sql') return sql({ dialect: TSQL, schema: schemaFrom(setup), upperCaseKeywords: true });
  if (track === 'csharp') {
    const language = StreamLanguage.define(csharp);
    return [language, EXTRA_COMPLETIONS.csharp.map((autocomplete) => language.data.of({ autocomplete }))];
  }
  if (track === 'yaml' || INFRASTRUCTURE.test(subject)) {
    const language = StreamLanguage.define(track === 'yaml' ? yaml : /docker/i.test(subject) ? dockerFile : /terraform/i.test(subject) ? ruby : yaml);
    return [language, EXTRA_COMPLETIONS.infrastructure.map((autocomplete) => language.data.of({ autocomplete }))];
  }
  return [
    javascript({ typescript: true }),
    EXTRA_COMPLETIONS.typescript.map((autocomplete) => typescriptLanguage.data.of({ autocomplete })),
  ];
}

@Component({
  selector: 'app-code-editor',
  template: `<div #host></div>`,
})
export class CodeEditor implements OnDestroy {
  readonly value = input.required<string>();
  readonly track = input.required<Track>();
  readonly label = input.required<string>();
  readonly readonly = input(false);
  readonly subject = input('');
  /** SQL that creates the tables, used to suggest table and column names. */
  readonly setup = input('');
  /** Free text such as a design answer: no code colours. */
  readonly prose = input(false);
  readonly edited = output<string>();

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private view?: EditorView;

  constructor() {
    afterNextRender(() => {
      this.view = new EditorView({ parent: this.host().nativeElement, state: this.createState() });
    });
    effect(() => {
      const value = this.value();
      untracked(() => {
        if (this.view && this.view.state.doc.toString() !== value) this.view.setState(this.createState());
      });
    });
  }

  ngOnDestroy(): void {
    this.view?.destroy();
  }

  private createState(): EditorState {
    return EditorState.create({
      doc: this.value(),
      extensions: [
        minimalSetup,
        this.prose() ? [] : [languageFor(this.track(), this.subject(), this.setup()), syntaxHighlighting(colors)],
        this.readonly() || this.prose()
          ? []
          : [
              autocompletion({ maxRenderedOptions: 40 }),
              closeBrackets(),
              keymap.of([{ key: 'Tab', run: acceptCompletion }, ...closeBracketsKeymap]),
            ],
        this.readonly() ? [] : keymap.of([indentWithTab]),
        this.prose() || !this.readonly() ? EditorView.lineWrapping : [],
        EditorState.readOnly.of(this.readonly()),
        EditorView.contentAttributes.of({ 'aria-label': this.label(), tabindex: '0' }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) this.edited.emit(u.state.doc.toString());
        }),
      ],
    });
  }
}
