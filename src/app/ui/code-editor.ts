import { Component, ElementRef, OnDestroy, afterNextRender, effect, input, output, untracked, viewChild } from '@angular/core';
import { indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { MSSQL, sql } from '@codemirror/lang-sql';
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { minimalSetup } from 'codemirror';
import type { Track } from '../../../shared/model';

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier, tags.operatorKeyword], color: 'var(--code-keyword)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: 'var(--code-number)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [tags.typeName, tags.className], color: 'var(--code-type)' },
]);

const LANGUAGES: Record<Track, () => Extension> = {
  csharp: () => StreamLanguage.define(csharp),
  sql: () => sql({ dialect: MSSQL }),
  typescript: () => javascript({ typescript: true }),
  engineering: () => javascript({ typescript: true }),
};

@Component({
  selector: 'app-code-editor',
  template: `<div #host></div>`,
})
export class CodeEditor implements OnDestroy {
  readonly value = input.required<string>();
  readonly track = input.required<Track>();
  readonly label = input.required<string>();
  readonly readonly = input(false);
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
        keymap.of([indentWithTab]),
        this.prose() ? [] : [LANGUAGES[this.track()](), syntaxHighlighting(colors)],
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
