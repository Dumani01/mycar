import type {ButtonHTMLAttributes} from 'react';
import {LoaderCircle} from 'lucide-react';

type SendButtonProps=ButtonHTMLAttributes<HTMLButtonElement>&{busy?:boolean};

/** Flight animation adapted to MyCar's compact composer and theme tokens. */
export default function SendButton({busy=false,className='',...props}:SendButtonProps){
  return <button {...props} type={props.type??'submit'} className={`chat-send animated-send ${className}`} aria-label={props['aria-label']??'Enviar consulta'} aria-busy={busy}>
    {busy?<LoaderCircle size={19} className="loading-icon" aria-hidden="true"/>:
      <span className="send-flight" aria-hidden="true"><span className="send-plane">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
          <path d="M1.946 9.315c-.522-.174-.527-.455.01-.634l19.087-6.362c.529-.176.832.12.684.638l-5.454 19.086c-.15.529-.455.547-.679.045L12 14l6-8-8 6-8.054-2.685z"/>
        </svg>
      </span></span>}
  </button>;
}
