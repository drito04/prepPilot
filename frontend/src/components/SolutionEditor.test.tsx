import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SolutionEditor } from './SolutionEditor';

it('keeps an accessible editable fallback when Monaco fails and applies remote code and permission changes',async()=>{
  const onChange=vi.fn();
  const props={language:'python',label:'Shared source',code:'print(1)',disabled:false,onChange};
  const {rerender}=render(<SolutionEditor {...props}/>);
  const loader=document.querySelector('script[src="/editor/vs/loader.js"]');
  if(loader)fireEvent.error(loader);
  const editor=screen.getByRole('textbox',{name:'Shared source'});
  expect(editor).toHaveValue('print(1)');
  fireEvent.change(editor,{target:{value:'print(2)'}});expect(onChange).toHaveBeenCalledWith('print(2)');
  rerender(<SolutionEditor {...props} code="print(3)" disabled/>);
  expect(editor).toHaveValue('print(3)');expect(editor).toHaveAttribute('readonly');
});
