import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PawPrint, UserRound, Phone, Mail, HeartHandshake, LockKeyhole } from "lucide-react";
import { findPublicTag } from "@/lib/public-tag";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Identificação do pet", description: "Ficha de identificação compartilhada pelo responsável.", robots: { index:false, follow:false, noarchive:true }, referrer:"no-referrer" };
export default async function TagPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let pet;
  try { pet = await findPublicTag(token); } catch {
    return <main className="public-tag-page"><span className="tag-brand"><PawPrint /> Identificação do pet</span><section className="public-tag-card tag-unavailable"><h1>Não foi possível abrir a ficha.</h1><p>Tente novamente em alguns instantes.</p><a className="public-contact-button" href={"/tag/"+encodeURIComponent(token)}>Tentar novamente</a></section></main>;
  }
  if (!pet) notFound();
  const digits=pet.phone?.replace(/\D/g, "") || "";
  const telephone=pet.phone?.startsWith("+")?"+"+digits:digits.length===10||digits.length===11?"+55"+digits:digits;
  const species:Record<string,string>={CAO:"Cachorro",GATO:"Gato",OUTRO:"Pet"};
  return <main className="public-tag-page">
    <span className="tag-brand"><PawPrint /> Identificação do pet</span>
    <section className="public-tag-card">
      <div className="public-tag-photo">{pet.photoKey?<img src={"/api/tags/"+encodeURIComponent(token)+"/photo"} alt={pet.name} />:<PawPrint />}<span><HeartHandshake size={17} /> Eu tenho uma família</span></div>
      <div className="public-tag-body"><p className="eyebrow">OLÁ, EU SOU</p><h1>{pet.name}<span>.</span></h1><p className="public-pet-description">{species[pet.species] || "Pet"} · {pet.breed}</p>
        <div className="public-guardian"><span className="guardian-avatar"><UserRound /></span><div><span>Responsável cadastrado</span><h2>{pet.guardianName}</h2></div></div>
        {(pet.phone || pet.email)?<div className="public-contact-list">{pet.phone && <a className="public-contact-button" href={"tel:"+telephone}><Phone size={20} /><span><strong>Ligar para o dono</strong><small>{pet.phone}</small></span></a>}{pet.email && <a className="public-contact-button secondary-contact" href={"mailto:"+pet.email}><Mail size={20} /><span><strong>Enviar e-mail</strong><small>{pet.email}</small></span></a>}</div>:<p className="tag-no-contact">O responsável escolheu exibir apenas o nome nesta ficha.</p>}
        <p className="public-tag-note"><LockKeyhole size={16} /> Contatos autorizados pelo dono. O histórico de saúde fica na área privada.</p>
      </div>
    </section>
    <a className="tag-home-link" href="/">Entrar na minha conta</a>
  </main>;
}
