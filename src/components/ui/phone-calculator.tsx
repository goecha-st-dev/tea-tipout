import type { RefObject } from 'react';
import { Calculator, X } from 'lucide-react';
import { Button } from './button';
import './phone-calculator.css';

export function PhoneCalculator({ dialogRef }: { dialogRef: RefObject<HTMLDialogElement | null> }) {
  return <dialog ref={dialogRef} className="phone-calculator-dialog no-print" aria-labelledby="phone-calculator-title">
    <div className="phone-calculator-heading">
      <Calculator size={24} aria-hidden="true" />
      <h2 id="phone-calculator-title">Phone calculator</h2>
      <Button variant="ghost" size="sm" aria-label="Close calculator help" onClick={() => dialogRef.current?.close()}><X size={20} aria-hidden="true" /></Button>
    </div>
    <p>Open your phone's Calculator app, then return here. Your service stays saved in the browser.</p>
    <h3>iPhone</h3>
    <a className="ui-button ui-button-default ui-button-default phone-calculator-link" href="shortcuts://run-shortcut?name=Tipout%20Calculator">Open calculator shortcut</a>
    <details>
      <summary>Set up the shortcut once</summary>
      <ol>
        <li>Open Apple's Shortcuts app and create a shortcut.</li>
        <li>Add the Open App action and choose Calculator.</li>
        <li>Name the shortcut Tipout Calculator.</li>
      </ol>
      <p>Return here and tap Open calculator shortcut. Your browser may ask for permission.</p>
    </details>
    <h3>Android or other phones</h3>
    <p>Switch to your phone's Calculator app using the home screen or app switcher, then return to Tipout Studio. A website cannot reliably launch every phone's calculator directly.</p>
    <Button variant="outline" onClick={() => dialogRef.current?.close()}>Back to service</Button>
  </dialog>;
}
