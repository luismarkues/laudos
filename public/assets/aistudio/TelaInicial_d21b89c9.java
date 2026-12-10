//alter VIEW vdemanda as
//SELECT * FROM demanda, tipodemanda, delegacia, delegado,vdelegacia,documento, procedimento,setor,cargo
//where
//    demanda.TIPO = tipodemanda.CODTIPO and
//    demanda.DELEGADO = delegado.CODDELEGADO and
//    demanda.DELEGREQUISITANTE = delegacia.CODDELEGACIA and
//    demanda.DELEGLAUDO = vdelegacia.CODDELEGACIALAUDO and
//    demanda.TIPODOC = documento.CODDOCUMENTO and
//    demanda.TIPOPROC = procedimento.CODPROCEDIMENTO and
//    tipodemanda.setor = setor.codsetor and
//    cargo.codcargo = delegado.cargo
/*edlaudo.setText(edlaudo.getText() +
 * To change this license header, choose License Headers in Project Properties.
 * To change this template file, choose Tools | Templates
 * and open the template in the editor.
 */
package formularios;

import javax.swing.table.DefaultTableModel;
import java.awt.Color;
import java.awt.Component;
import java.awt.Dimension;
import java.io.File;
import java.io.IOException;
import java.sql.SQLException;
import java.text.ParseException;
import java.util.logging.Level;
import java.util.logging.Logger;

import model.DAO.ModPerguntaDao;
import model.DAO.DelegaciaDAO;
import model.DAO.DelegadoDAO;
import model.DAO.DemandaDAO;
import model.DAO.DescricaoDAO;
import model.DAO.DocumentoDAO;
import model.DAO.ObjetoDAO;
import model.DAO.ProcedimentoDAO;
import model.DAO.RelTipoItemDAO;
import model.DAO.TipoDAO;
import model.DAO.VeiculosDAO;
import model.bean.Delegado;
import model.bean.Demanda;
import model.bean.Descricao;
import model.bean.Perguntas;
import model.bean.RelTipoItem;
import model.bean.Usuario;
import model.bean.Veiculos;
import model.DAO.UsuarioDAO;
import model.bean.Objeto;

import model.bean.Delegacia;
import model.bean.Documento;
import model.bean.Procedimento;
import model.bean.Tipo;
import funcao.funcao;
import formularios.TelaSenha;

import funcao.imprimir;
import java.awt.event.KeyEvent;
import java.io.FileNotFoundException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.GregorianCalendar;
import java.util.List;
import javax.swing.JFileChooser;

import javax.swing.JFrame;
import javax.swing.JOptionPane;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.JTextPane;
import javax.swing.SwingConstants;
import javax.swing.table.DefaultTableCellRenderer;
import javax.swing.table.JTableHeader;
import javax.swing.table.TableColumnModel;
import javax.swing.text.MaskFormatter;
import javax.swing.filechooser.FileNameExtensionFilter;
import javax.swing.text.BadLocationException;
import javax.swing.text.SimpleAttributeSet;
import javax.swing.text.StyleConstants;
import javax.swing.text.StyledDocument;
import org.docx4j.openpackaging.exceptions.Docx4JException;
import java.awt.Desktop;
import java.net.URI;
import java.net.URISyntaxException;
import java.io.IOException;
import java.util.Arrays;
import java.util.Collections;
import java.util.Enumeration;
import javax.swing.AbstractButton;
import javax.swing.ButtonModel;
import javax.swing.JComboBox;
import javax.swing.JRadioButton;

/**
 *
 * @author LCM
 */
public class TelaInicial extends javax.swing.JFrame {

    //Dados do Usu�rio
    public static String CodUsuario;
    static String NomeUsuario;

    public String getCodUsuario() {
        return CodUsuario;
    }
    static String CargoUsuario;
    static int SetorUsuario;
    static String Introducao;
    static String Historico;
    static String conclusao;
    public String cbtexto = "";
    public String demandaanterior = "XXX";//guarda a demanda antes de alterar a demanda
    public String palavra = "";
    public String setor = "";
    public int tipoatual = 0;
//    private List<JRadioButton> radios = new ArrayList<>();

    public static String getIntroducao() {
        return Introducao;
    }

    public static void setIntroducao(String Introducao) {
        TelaInicial.Introducao = Introducao;
    }

    public static String getHistorico() {
        return Historico;
    }

    public static void setHistorico(String Historico) {
        TelaInicial.Historico = Historico;
    }

    public static String getConclusao() {
        return Conclusao;
    }

    public static void setConclusao(String Conclusao) {
        TelaInicial.Conclusao = Conclusao;
    }
    static String Conclusao;
    static String artigo;
    static Integer lacre;
    //Fim Dados do Usu�rio
    public static File diretorio = new File("C:\\perícia\\");
    public static File diretorio1;
    static String Coddemanda;
    public static String dir;

    static String arquivotxt;

    public static String getArquivotxt() {
        return arquivotxt;
    }

    public static void setArquivotxt(String arquivotxt) {
        TelaInicial.arquivotxt = arquivotxt;
    }
    static String textoaviso;
    static String textoradio;

    static int ctipo;
    static int citem;
    static String textoitem;
    static String alteroutipo;
    static int pont = 1;
    static String pveic = "";
    JFrame form = new JFrame();
    static String buscacombo;
    static Boolean laudo = true;

    private String imgAFile;
    private String imgBFile;
    private int rd;
    private int rd2;

    public static String getTextoitem() {
        return textoitem;
    }

    public static void setTextoitem(String textoitem) {
        TelaInicial.textoitem = textoitem;
    }

    public static int getCtipo() {
        return ctipo;
    }

    public static void setCtipo(int ctipo) {
        TelaInicial.ctipo = ctipo;
    }

    public static int getCitem() {
        return citem;
    }

    public static void setCitem(int citem) {
        TelaInicial.citem = citem;
    }

    public static String getCoddemanda() {
        return Coddemanda;
    }

    public static void setCoddemanda(String Coddemanda) {
        TelaInicial.Coddemanda = Coddemanda;
    }

    public static String getNomeUsuario() {
        return NomeUsuario;
    }

    public static void setNomeUsuario(String NomeUsuario) {
        TelaInicial.NomeUsuario = NomeUsuario;
    }

    public static String getCargoUsuario() {
        return CargoUsuario;
    }

    public static void setCargoUsuario(String CargoUsuario) {
        TelaInicial.CargoUsuario = CargoUsuario;
    }

    public static String getArtigo() {
        return artigo;
    }

    public static void setArtigo(String artigo) {
        TelaInicial.artigo = artigo;
    }

    public static int getLacre() {
        return lacre;
    }

    public static void setLacre(int lacre) {
        TelaInicial.lacre = lacre;
    }

    /**
     *
     * Creates new form TelaInicial
     */
    public TelaInicial() throws CloneNotSupportedException {
        initComponents();

        EdEndereco.setWrapStyleWord(true);
        EdEndereco.setLineWrap(true);
        EdObservacao.setWrapStyleWord(true);
        EdObservacao.setLineWrap(true);
        EdObjetos.setWrapStyleWord(true);
        EdObjetos.setLineWrap(true);
        verificar();

        TelaSenha dialog = new TelaSenha(new javax.swing.JFrame(), true);
        dialog.addWindowListener(new java.awt.event.WindowAdapter() {
            @Override
            public void windowClosing(java.awt.event.WindowEvent e) {
                System.exit(0);
            }
        });
        if (CodUsuario == "xxx") {
            System.exit(0);
        }
        dialog.setVisible(true);

        alteroutipo = "";
        TabLaudo.setEnabledAt(1, false);
        JTextPane textPane = new JTextPane();
        textPane.setPreferredSize(new java.awt.Dimension(400, 300));
        // Define o estilo com recuo na primeira linha
        SimpleAttributeSet indentAttributeSet = new SimpleAttributeSet();
        StyleConstants.setFirstLineIndent(indentAttributeSet, 30); // 20 pontos de recuo

        // Texto de exemplo com v�rios par�grafos
        // Aplica o estilo a cada par�grafo
        StyledDocument doc = EdDescricao.getStyledDocument();
        try {
            doc.insertString(0, "erro", null); // verificar erro
            int length = doc.getLength();
            for (int start = 0; start < length;) {
                int end = doc.getParagraphElement(start).getEndOffset();
                doc.setParagraphAttributes(start, end - start, indentAttributeSet, false);
                start = end;
            }
        } catch (BadLocationException e) {
            funcao.mostrarerro(e.toString());
            e.printStackTrace();
        }
        EdDescricao.add(new JScrollPane(textPane));
        Usuario usuario = new Usuario();
        UsuarioDAO usuariodao = new UsuarioDAO();

        usuario = usuariodao.buscarusuario(CodUsuario);

        if (usuario != null) {
            CodUsuario = usuario.getCodUsuario();
            NomeUsuario = usuario.getNomeUsuario();
            CargoUsuario = usuario.getCargoUsuario();
            artigo = usuario.getArtigoUsuario();
            lacre = usuario.getLacre();
            Introducao = usuario.getIntroducao();
            Historico = usuario.getHistorico();
            Conclusao = usuario.getConclusao();
            SetorUsuario = usuario.getSetor();
            tabpergunta2.setAutoscrolls(true);
            tabdemanda.setAutoscrolls(true);
            dir = usuario.getDiretorio();
        }
        setor = "";
        preenchercb();
        configurarAutoCompletar(CbTipo);
        configurarAutoCompletar(CbDelegado);
        configurarAutoCompletar(CbDelegSolicitante);
        configurarAutoCompletar(CbDelegLaudo);
        configurarAutoCompletar(CbDocumento);
        configurarAutoCompletar(CbProcedimento);
        try {
            preencher();
        } catch (Exception e) {
            System.out.println("");
        }

    }

    public void verificar() {
        File existe = new File("C:\\perícia\\aberto.mpg");
        int opcao = 0;
        if (existe.exists()) {
            Object[] options = {"Sim", "Não"};
            opcao = JOptionPane.showOptionDialog(null, "O Programa já está aberto. Abrir novamente?", "Criando documento", JOptionPane.DEFAULT_OPTION, JOptionPane.WARNING_MESSAGE, null, options, options[0]);
        } else
          try {
            existe.createNewFile();
        } catch (IOException ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        }

        if (opcao == 1) {
            System.exit(0);
        } else {
            jPanel01.setSize(0, 0);
        }
    }

    /**
     * This method is called from within the constructor to initialize the form.
     * WARNING: Do NOT modify this code. The content of this method is always
     * regenerated by the Form Editor.
     */
    @SuppressWarnings("unchecked")
    // <editor-fold defaultstate="collapsed" desc="Generated Code">//GEN-BEGIN:initComponents
    private void initComponents() {

        bg1 = new javax.swing.ButtonGroup();
        jMenu1 = new javax.swing.JMenu();
        jMenuItem1 = new javax.swing.JMenuItem();
        jMenuBar2 = new javax.swing.JMenuBar();
        jMenu3 = new javax.swing.JMenu();
        jMenu4 = new javax.swing.JMenu();
        buttonGroup1 = new javax.swing.ButtonGroup();
        buttonGroup2 = new javax.swing.ButtonGroup();
        buttonGroup3 = new javax.swing.ButtonGroup();
        TabLaudo = new javax.swing.JTabbedPane();
        jPanel01 = new javax.swing.JPanel();
        jPanel4 = new javax.swing.JPanel();
        jPanel8 = new javax.swing.JPanel();
        label40 = new java.awt.Label();
        EdDtdocumento = new javax.swing.JFormattedTextField();
        label39 = new java.awt.Label();
        EdDtRecebidoIC = new javax.swing.JFormattedTextField();
        label37 = new java.awt.Label();
        label38 = new java.awt.Label();
        EdDtPericia = new javax.swing.JFormattedTextField();
        label31 = new java.awt.Label();
        EdDtEntrega = new javax.swing.JFormattedTextField();
        jPanel6 = new javax.swing.JPanel();
        label22 = new java.awt.Label();
        EdDemanda = new java.awt.TextField();
        label2 = new java.awt.Label();
        CbTipo = new javax.swing.JComboBox<>();
        label16 = new java.awt.Label();
        CbDelegado = new javax.swing.JComboBox<>();
        label15 = new java.awt.Label();
        CbDelegSolicitante = new javax.swing.JComboBox<>();
        CbDelegLaudo = new javax.swing.JComboBox<>();
        label17 = new java.awt.Label();
        label18 = new java.awt.Label();
        CbDocumento = new javax.swing.JComboBox<>();
        EdDocumento = new java.awt.TextField();
        label19 = new java.awt.Label();
        CbProcedimento = new javax.swing.JComboBox<>();
        EdProcedimento = new java.awt.TextField();
        RbLaudo = new javax.swing.JRadioButton();
        RbErrata = new javax.swing.JRadioButton();
        RbIt = new javax.swing.JRadioButton();
        RbAtendimento = new javax.swing.JRadioButton();
        RbCobranca = new javax.swing.JRadioButton();
        jPanel2 = new javax.swing.JPanel();
        jPanel7 = new javax.swing.JPanel();
        label4 = new java.awt.Label();
        label30 = new java.awt.Label();
        label32 = new java.awt.Label();
        jScrollPane8 = new javax.swing.JScrollPane();
        EdEndereco = new javax.swing.JTextArea();
        jScrollPane2 = new javax.swing.JScrollPane();
        EdObservacao = new javax.swing.JTextArea();
        jScrollPane4 = new javax.swing.JScrollPane();
        EdObjetos = new javax.swing.JTextArea();
        label33 = new java.awt.Label();
        ch10 = new java.awt.Checkbox();
        jPanel5 = new javax.swing.JPanel();
        jPanel9 = new javax.swing.JPanel();
        Btgravar = new javax.swing.JButton();
        BtLaudo = new javax.swing.JButton();
        btdiretorio = new javax.swing.JButton();
        BtObjeto = new javax.swing.JButton();
        BtVeiculo = new javax.swing.JButton();
        btlocalizar = new javax.swing.JButton();
        jButton1 = new javax.swing.JButton();
        jScrollPane1 = new javax.swing.JScrollPane();
        tabdemanda = new javax.swing.JTable();
        jPanel3 = new javax.swing.JPanel();
        jScrollPane5 = new javax.swing.JScrollPane();
        tbveiculo = new javax.swing.JTable();
        panel1 = new java.awt.Panel();
        Rd10 = new javax.swing.JRadioButton();
        Rd8 = new javax.swing.JRadioButton();
        Rd9 = new javax.swing.JRadioButton();
        Rd7 = new javax.swing.JRadioButton();
        Rd6 = new javax.swing.JRadioButton();
        Rd5 = new javax.swing.JRadioButton();
        Rd4 = new javax.swing.JRadioButton();
        Rd3 = new javax.swing.JRadioButton();
        Rd2 = new javax.swing.JRadioButton();
        Rd1 = new javax.swing.JRadioButton();
        Rd11 = new javax.swing.JRadioButton();
        Rd12 = new javax.swing.JRadioButton();
        Rd13 = new javax.swing.JRadioButton();
        Rd14 = new javax.swing.JRadioButton();
        Rd15 = new javax.swing.JRadioButton();
        Rd16 = new javax.swing.JRadioButton();
        jScrollPane7 = new javax.swing.JScrollPane();
        tabpergunta2 = new javax.swing.JTable();
        btpergunta = new javax.swing.JButton();
        jScrollPane3 = new javax.swing.JScrollPane();
        EdDescricao = new javax.swing.JTextPane();
        btdiretorio1 = new javax.swing.JButton();
        btAlterarItem = new javax.swing.JButton();
        jMenuBar1 = new javax.swing.JMenuBar();
        jMenu2 = new javax.swing.JMenu();
        jMenuItem2 = new javax.swing.JMenuItem();
        jMenuItem4 = new javax.swing.JMenuItem();
        jMenuItem3 = new javax.swing.JMenuItem();
        jMenuItem5 = new javax.swing.JMenuItem();
        jMenuItem6 = new javax.swing.JMenuItem();
        jMenuItem9 = new javax.swing.JMenuItem();
        jMenu6 = new javax.swing.JMenu();
        jMenuItem7 = new javax.swing.JMenuItem();
        jMenuItem8 = new javax.swing.JMenuItem();

        jMenu1.setText("jMenu1");

        jMenuItem1.setText("jMenuItem1");

        jMenu3.setText("File");
        jMenuBar2.add(jMenu3);

        jMenu4.setText("Edit");
        jMenuBar2.add(jMenu4);

        setDefaultCloseOperation(javax.swing.WindowConstants.EXIT_ON_CLOSE);
        setTitle("Sistema de Eboração de Laudos");
        setBackground(new java.awt.Color(0, 66, 88));
        setExtendedState(6);
        addWindowListener(new java.awt.event.WindowAdapter() {
            public void windowActivated(java.awt.event.WindowEvent evt) {
                formWindowActivated(evt);
            }
            public void windowClosed(java.awt.event.WindowEvent evt) {
                formWindowClosed(evt);
            }
            public void windowClosing(java.awt.event.WindowEvent evt) {
                formWindowClosing(evt);
            }
            public void windowDeactivated(java.awt.event.WindowEvent evt) {
                formWindowDeactivated(evt);
            }
        });

        TabLaudo.setBackground(new java.awt.Color(0, 66, 88));
        TabLaudo.setForeground(new java.awt.Color(255, 255, 255));
        TabLaudo.setMaximumSize(new java.awt.Dimension(1366, 651));
        TabLaudo.setName("Jveiculo"); // NOI18N
        TabLaudo.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                TabLaudoFocusGained(evt);
            }
            public void focusLost(java.awt.event.FocusEvent evt) {
                TabLaudoFocusLost(evt);
            }
        });

        jPanel01.setBackground(new java.awt.Color(0, 66, 88));
        jPanel01.setBorder(javax.swing.BorderFactory.createBevelBorder(javax.swing.border.BevelBorder.RAISED));
        jPanel01.setMaximumSize(new java.awt.Dimension(1300, 646));
        jPanel01.setPreferredSize(new java.awt.Dimension(1300, 623));
        jPanel01.addComponentListener(new java.awt.event.ComponentAdapter() {
            public void componentShown(java.awt.event.ComponentEvent evt) {
                jPanel01ComponentShown(evt);
            }
        });

        jPanel4.setBackground(new java.awt.Color(152, 205, 215));
        jPanel4.setBorder(javax.swing.BorderFactory.createBevelBorder(javax.swing.border.BevelBorder.RAISED));
        jPanel4.setMaximumSize(new java.awt.Dimension(1176, 332));
        jPanel4.setMinimumSize(new java.awt.Dimension(1176, 332));

        jPanel8.setBackground(new java.awt.Color(152, 205, 215));
        jPanel8.setBorder(javax.swing.BorderFactory.createEtchedBorder());
        jPanel8.setMaximumSize(new java.awt.Dimension(190, 197));
        jPanel8.setMinimumSize(new java.awt.Dimension(190, 197));

        label40.setText("Documento");

        try {
            EdDtdocumento.setFormatterFactory(new javax.swing.text.DefaultFormatterFactory(new javax.swing.text.MaskFormatter("##/##/####")));
        } catch (java.text.ParseException ex) {
            ex.printStackTrace();
        }
        EdDtdocumento.setText("2 /  /    ");
        EdDtdocumento.setMargin(new java.awt.Insets(1, 1, 1, 1));
        EdDtdocumento.setMaximumSize(new java.awt.Dimension(100, 30));
        EdDtdocumento.setMinimumSize(new java.awt.Dimension(100, 30));
        EdDtdocumento.setName(""); // NOI18N
        EdDtdocumento.setPreferredSize(new java.awt.Dimension(100, 30));
        EdDtdocumento.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                EdDtdocumentoMouseClicked(evt);
            }
        });
        EdDtdocumento.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                EdDtdocumentoActionPerformed(evt);
            }
        });
        EdDtdocumento.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdDtdocumentoKeyReleased(evt);
            }
        });

        label39.setMaximumSize(new java.awt.Dimension(78, 20));
        label39.setName("dtreceb"); // NOI18N
        label39.setText("Recebimento");

        try {
            EdDtRecebidoIC.setFormatterFactory(new javax.swing.text.DefaultFormatterFactory(new javax.swing.text.MaskFormatter("##/##/####")));
        } catch (java.text.ParseException ex) {
            ex.printStackTrace();
        }
        EdDtRecebidoIC.setMargin(new java.awt.Insets(1, 1, 1, 1));
        EdDtRecebidoIC.setMaximumSize(new java.awt.Dimension(100, 30));
        EdDtRecebidoIC.setMinimumSize(new java.awt.Dimension(100, 30));
        EdDtRecebidoIC.setPreferredSize(new java.awt.Dimension(100, 30));
        EdDtRecebidoIC.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                EdDtRecebidoICFocusGained(evt);
            }
        });
        EdDtRecebidoIC.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdDtRecebidoICKeyReleased(evt);
            }
        });

        label37.setText("Perícia");

        label38.setMaximumSize(new java.awt.Dimension(47, 20));
        label38.setText("Entrega");

        try {
            EdDtPericia.setFormatterFactory(new javax.swing.text.DefaultFormatterFactory(new javax.swing.text.MaskFormatter("##/##/####")));
        } catch (java.text.ParseException ex) {
            ex.printStackTrace();
        }
        EdDtPericia.setText("2 /  /    ");
        EdDtPericia.setMargin(new java.awt.Insets(1, 1, 1, 1));
        EdDtPericia.setMaximumSize(new java.awt.Dimension(100, 30));
        EdDtPericia.setMinimumSize(new java.awt.Dimension(100, 30));
        EdDtPericia.setName(""); // NOI18N
        EdDtPericia.setPreferredSize(new java.awt.Dimension(100, 30));
        EdDtPericia.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                EdDtPericiaFocusGained(evt);
            }
        });
        EdDtPericia.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdDtPericiaKeyReleased(evt);
            }
        });

        label31.setText("DATAS");

        EdDtEntrega.setFormatterFactory(new javax.swing.text.DefaultFormatterFactory(new javax.swing.text.DateFormatter(java.text.DateFormat.getDateInstance(java.text.DateFormat.SHORT))));
        EdDtEntrega.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                EdDtEntregaActionPerformed(evt);
            }
        });

        javax.swing.GroupLayout jPanel8Layout = new javax.swing.GroupLayout(jPanel8);
        jPanel8.setLayout(jPanel8Layout);
        jPanel8Layout.setHorizontalGroup(
            jPanel8Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel8Layout.createSequentialGroup()
                .addComponent(label31, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
            .addGroup(jPanel8Layout.createSequentialGroup()
                .addContainerGap()
                .addGroup(jPanel8Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel8Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.TRAILING, false)
                        .addGroup(javax.swing.GroupLayout.Alignment.LEADING, jPanel8Layout.createSequentialGroup()
                            .addComponent(label39, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                            .addComponent(EdDtRecebidoIC, javax.swing.GroupLayout.PREFERRED_SIZE, 82, javax.swing.GroupLayout.PREFERRED_SIZE))
                        .addGroup(javax.swing.GroupLayout.Alignment.LEADING, jPanel8Layout.createSequentialGroup()
                            .addComponent(label37, javax.swing.GroupLayout.PREFERRED_SIZE, 53, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                            .addComponent(EdDtPericia, javax.swing.GroupLayout.PREFERRED_SIZE, 82, javax.swing.GroupLayout.PREFERRED_SIZE))
                        .addGroup(javax.swing.GroupLayout.Alignment.LEADING, jPanel8Layout.createSequentialGroup()
                            .addComponent(label40, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addGap(20, 20, 20)
                            .addComponent(EdDtdocumento, javax.swing.GroupLayout.PREFERRED_SIZE, 82, javax.swing.GroupLayout.PREFERRED_SIZE)))
                    .addGroup(jPanel8Layout.createSequentialGroup()
                        .addComponent(label38, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addGap(41, 41, 41)
                        .addComponent(EdDtEntrega, javax.swing.GroupLayout.DEFAULT_SIZE, 82, Short.MAX_VALUE)
                        .addContainerGap())))
        );
        jPanel8Layout.setVerticalGroup(
            jPanel8Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel8Layout.createSequentialGroup()
                .addGroup(jPanel8Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel8Layout.createSequentialGroup()
                        .addGroup(jPanel8Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                            .addGroup(jPanel8Layout.createSequentialGroup()
                                .addGroup(jPanel8Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                                    .addGroup(jPanel8Layout.createSequentialGroup()
                                        .addComponent(label31, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                                        .addComponent(EdDtdocumento, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                                    .addGroup(jPanel8Layout.createSequentialGroup()
                                        .addGap(0, 0, Short.MAX_VALUE)
                                        .addComponent(label40, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)))
                                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                                .addComponent(EdDtRecebidoIC, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
                            .addGroup(jPanel8Layout.createSequentialGroup()
                                .addGap(0, 0, Short.MAX_VALUE)
                                .addComponent(label39, javax.swing.GroupLayout.PREFERRED_SIZE, 10, javax.swing.GroupLayout.PREFERRED_SIZE)))
                        .addGap(20, 20, 20)
                        .addComponent(label37, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                    .addGroup(jPanel8Layout.createSequentialGroup()
                        .addGap(0, 0, Short.MAX_VALUE)
                        .addComponent(EdDtPericia, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)))
                .addGap(18, 18, 18)
                .addGroup(jPanel8Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.TRAILING)
                    .addComponent(label38, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(EdDtEntrega, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addContainerGap())
        );

        jPanel6.setBackground(new java.awt.Color(152, 205, 215));
        jPanel6.setBorder(javax.swing.BorderFactory.createEtchedBorder());
        jPanel6.setMaximumSize(new java.awt.Dimension(511, 316));
        jPanel6.setMinimumSize(new java.awt.Dimension(511, 316));

        label22.setText("Demanda");

        EdDemanda.setMaximumSize(new java.awt.Dimension(120, 25));
        EdDemanda.setMinimumSize(new java.awt.Dimension(120, 25));
        EdDemanda.setName(""); // NOI18N
        EdDemanda.setPreferredSize(new java.awt.Dimension(100, 25));
        EdDemanda.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                EdDemandaFocusGained(evt);
            }
            public void focusLost(java.awt.event.FocusEvent evt) {
                EdDemandaFocusLost(evt);
            }
        });
        EdDemanda.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                EdDemandaActionPerformed(evt);
            }
        });
        EdDemanda.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyPressed(java.awt.event.KeyEvent evt) {
                EdDemandaKeyPressed(evt);
            }
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdDemandaKeyReleased(evt);
            }
        });

        label2.setText("Tipo");

        CbTipo.setEditable(true);
        CbTipo.setMaximumRowCount(10);
        CbTipo.setMaximumSize(new java.awt.Dimension(160, 30));
        CbTipo.setMinimumSize(new java.awt.Dimension(160, 30));
        CbTipo.setName(""); // NOI18N
        CbTipo.setPreferredSize(new java.awt.Dimension(160, 30));
        CbTipo.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                CbTipoFocusGained(evt);
            }
            public void focusLost(java.awt.event.FocusEvent evt) {
                CbTipoFocusLost(evt);
            }
        });
        CbTipo.addPopupMenuListener(new javax.swing.event.PopupMenuListener() {
            public void popupMenuCanceled(javax.swing.event.PopupMenuEvent evt) {
                CbTipoPopupMenuCanceled(evt);
            }
            public void popupMenuWillBecomeInvisible(javax.swing.event.PopupMenuEvent evt) {
                CbTipoPopupMenuWillBecomeInvisible(evt);
            }
            public void popupMenuWillBecomeVisible(javax.swing.event.PopupMenuEvent evt) {
                CbTipoPopupMenuWillBecomeVisible(evt);
            }
        });
        CbTipo.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                CbTipoMouseClicked(evt);
            }
            public void mouseEntered(java.awt.event.MouseEvent evt) {
                CbTipoMouseEntered(evt);
            }
            public void mouseExited(java.awt.event.MouseEvent evt) {
                CbTipoMouseExited(evt);
            }
            public void mousePressed(java.awt.event.MouseEvent evt) {
                CbTipoMousePressed(evt);
            }
            public void mouseReleased(java.awt.event.MouseEvent evt) {
                CbTipoMouseReleased(evt);
            }
        });
        CbTipo.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                CbTipoActionPerformed(evt);
            }
        });
        CbTipo.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyPressed(java.awt.event.KeyEvent evt) {
                CbTipoKeyPressed(evt);
            }
            public void keyReleased(java.awt.event.KeyEvent evt) {
                CbTipoKeyReleased(evt);
            }
        });

        label16.setText("Requisitante");

        CbDelegado.setAlignmentX(1.0F);
        CbDelegado.setAlignmentY(1.0F);
        CbDelegado.setBorder(javax.swing.BorderFactory.createEmptyBorder(1, 1, 1, 1));
        CbDelegado.setLightWeightPopupEnabled(false);
        CbDelegado.setMaximumSize(new java.awt.Dimension(460, 30));
        CbDelegado.setMinimumSize(new java.awt.Dimension(460, 30));
        CbDelegado.setPreferredSize(new java.awt.Dimension(460, 30));

        label15.setText("Delegacia");

        CbDelegSolicitante.setAlignmentX(1.0F);
        CbDelegSolicitante.setAlignmentY(1.0F);
        CbDelegSolicitante.setBorder(javax.swing.BorderFactory.createEmptyBorder(1, 1, 1, 1));
        CbDelegSolicitante.setLightWeightPopupEnabled(false);
        CbDelegSolicitante.setMaximumSize(new java.awt.Dimension(460, 30));
        CbDelegSolicitante.setMinimumSize(new java.awt.Dimension(460, 30));
        CbDelegSolicitante.setPreferredSize(new java.awt.Dimension(460, 30));
        CbDelegSolicitante.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                CbDelegSolicitanteFocusGained(evt);
            }
        });
        CbDelegSolicitante.addPopupMenuListener(new javax.swing.event.PopupMenuListener() {
            public void popupMenuCanceled(javax.swing.event.PopupMenuEvent evt) {
            }
            public void popupMenuWillBecomeInvisible(javax.swing.event.PopupMenuEvent evt) {
                CbDelegSolicitantePopupMenuWillBecomeInvisible(evt);
            }
            public void popupMenuWillBecomeVisible(javax.swing.event.PopupMenuEvent evt) {
                CbDelegSolicitantePopupMenuWillBecomeVisible(evt);
            }
        });
        CbDelegSolicitante.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                CbDelegSolicitanteMouseClicked(evt);
            }
            public void mouseReleased(java.awt.event.MouseEvent evt) {
                CbDelegSolicitanteMouseReleased(evt);
            }
        });
        CbDelegSolicitante.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                CbDelegSolicitanteActionPerformed(evt);
            }
        });
        CbDelegSolicitante.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                CbDelegSolicitanteKeyReleased(evt);
            }
        });

        CbDelegLaudo.setAlignmentX(1.0F);
        CbDelegLaudo.setAlignmentY(1.0F);
        CbDelegLaudo.setBorder(javax.swing.BorderFactory.createEmptyBorder(1, 1, 1, 1));
        CbDelegLaudo.setMaximumSize(new java.awt.Dimension(460, 30));
        CbDelegLaudo.setMinimumSize(new java.awt.Dimension(460, 30));
        CbDelegLaudo.setPreferredSize(new java.awt.Dimension(460, 30));
        CbDelegLaudo.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                CbDelegLaudoFocusGained(evt);
            }
        });
        CbDelegLaudo.addPopupMenuListener(new javax.swing.event.PopupMenuListener() {
            public void popupMenuCanceled(javax.swing.event.PopupMenuEvent evt) {
            }
            public void popupMenuWillBecomeInvisible(javax.swing.event.PopupMenuEvent evt) {
                CbDelegLaudoPopupMenuWillBecomeInvisible(evt);
            }
            public void popupMenuWillBecomeVisible(javax.swing.event.PopupMenuEvent evt) {
                CbDelegLaudoPopupMenuWillBecomeVisible(evt);
            }
        });
        CbDelegLaudo.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                CbDelegLaudoMouseClicked(evt);
            }
        });
        CbDelegLaudo.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                CbDelegLaudoActionPerformed(evt);
            }
        });
        CbDelegLaudo.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                CbDelegLaudoKeyReleased(evt);
            }
        });

        label17.setText("Encaminhar");

        label18.setText("Documento");

        CbDocumento.setBorder(javax.swing.BorderFactory.createEmptyBorder(1, 1, 1, 1));
        CbDocumento.setMaximumSize(new java.awt.Dimension(160, 30));
        CbDocumento.setMinimumSize(new java.awt.Dimension(160, 30));
        CbDocumento.setPreferredSize(new java.awt.Dimension(160, 30));
        CbDocumento.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                CbDocumentoFocusGained(evt);
            }
        });
        CbDocumento.addPopupMenuListener(new javax.swing.event.PopupMenuListener() {
            public void popupMenuCanceled(javax.swing.event.PopupMenuEvent evt) {
            }
            public void popupMenuWillBecomeInvisible(javax.swing.event.PopupMenuEvent evt) {
                CbDocumentoPopupMenuWillBecomeInvisible(evt);
            }
            public void popupMenuWillBecomeVisible(javax.swing.event.PopupMenuEvent evt) {
                CbDocumentoPopupMenuWillBecomeVisible(evt);
            }
        });
        CbDocumento.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                CbDocumentoActionPerformed(evt);
            }
        });

        EdDocumento.setMaximumSize(new java.awt.Dimension(8, 20));
        EdDocumento.setMinimumSize(new java.awt.Dimension(8, 20));
        EdDocumento.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusLost(java.awt.event.FocusEvent evt) {
                EdDocumentoFocusLost(evt);
            }
        });

        label19.setText("Procedimento");

        CbProcedimento.setToolTipText("");
        CbProcedimento.setBorder(javax.swing.BorderFactory.createEmptyBorder(1, 1, 1, 1));
        CbProcedimento.setLightWeightPopupEnabled(false);
        CbProcedimento.setMaximumSize(new java.awt.Dimension(160, 30));
        CbProcedimento.setMinimumSize(new java.awt.Dimension(160, 30));
        CbProcedimento.setPreferredSize(new java.awt.Dimension(160, 30));
        CbProcedimento.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                CbProcedimentoActionPerformed(evt);
            }
        });

        EdProcedimento.setMaximumSize(new java.awt.Dimension(8, 60));
        EdProcedimento.setMinimumSize(new java.awt.Dimension(8, 60));
        EdProcedimento.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusLost(java.awt.event.FocusEvent evt) {
                EdProcedimentoFocusLost(evt);
            }
        });

        buttonGroup2.add(RbLaudo);
        RbLaudo.setSelected(true);
        RbLaudo.setText("Laudo");

        buttonGroup2.add(RbErrata);
        RbErrata.setText("Errata");
        RbErrata.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                RbErrataMouseClicked(evt);
            }
            public void mouseReleased(java.awt.event.MouseEvent evt) {
                RbErrataMouseReleased(evt);
            }
        });

        buttonGroup2.add(RbIt);
        RbIt.setFont(new java.awt.Font("Segoe UI", 0, 14)); // NOI18N
        RbIt.setText("Informação Técnica");

        RbAtendimento.setText("Requisitada");
        RbAtendimento.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                RbAtendimentoActionPerformed(evt);
            }
        });

        RbCobranca.setText("Cobrança");
        RbCobranca.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                RbCobrancaActionPerformed(evt);
            }
        });

        javax.swing.GroupLayout jPanel6Layout = new javax.swing.GroupLayout(jPanel6);
        jPanel6.setLayout(jPanel6Layout);
        jPanel6Layout.setHorizontalGroup(
            jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel6Layout.createSequentialGroup()
                .addContainerGap()
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(label22, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label2, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label16, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label15, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label17, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label18, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label19, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addGap(3, 3, 3)
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel6Layout.createSequentialGroup()
                        .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                            .addComponent(EdDemanda, javax.swing.GroupLayout.PREFERRED_SIZE, 131, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addComponent(RbLaudo))
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                            .addComponent(RbAtendimento, javax.swing.GroupLayout.PREFERRED_SIZE, 167, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addComponent(RbIt, javax.swing.GroupLayout.PREFERRED_SIZE, 151, javax.swing.GroupLayout.PREFERRED_SIZE))
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                            .addComponent(RbErrata)
                            .addComponent(RbCobranca, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)))
                    .addGroup(jPanel6Layout.createSequentialGroup()
                        .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                            .addGroup(jPanel6Layout.createSequentialGroup()
                                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING, false)
                                    .addComponent(CbDocumento, 0, 308, Short.MAX_VALUE)
                                    .addComponent(CbProcedimento, 0, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
                                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING, false)
                                    .addComponent(EdDocumento, javax.swing.GroupLayout.DEFAULT_SIZE, 126, Short.MAX_VALUE)
                                    .addComponent(EdProcedimento, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)))
                            .addComponent(CbTipo, javax.swing.GroupLayout.PREFERRED_SIZE, 452, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addComponent(CbDelegado, javax.swing.GroupLayout.PREFERRED_SIZE, 452, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addComponent(CbDelegSolicitante, javax.swing.GroupLayout.PREFERRED_SIZE, 452, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addComponent(CbDelegLaudo, javax.swing.GroupLayout.PREFERRED_SIZE, 452, javax.swing.GroupLayout.PREFERRED_SIZE))
                        .addGap(0, 4, Short.MAX_VALUE)))
                .addContainerGap())
        );
        jPanel6Layout.setVerticalGroup(
            jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel6Layout.createSequentialGroup()
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                        .addGroup(jPanel6Layout.createSequentialGroup()
                            .addGap(5, 5, 5)
                            .addComponent(label22, javax.swing.GroupLayout.PREFERRED_SIZE, 20, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addGap(2, 2, 2))
                        .addComponent(EdDemanda, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, 25, javax.swing.GroupLayout.PREFERRED_SIZE))
                    .addGroup(jPanel6Layout.createSequentialGroup()
                        .addContainerGap()
                        .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                            .addComponent(RbAtendimento)
                            .addComponent(RbCobranca))))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                        .addComponent(RbLaudo, javax.swing.GroupLayout.Alignment.TRAILING)
                        .addComponent(RbIt, javax.swing.GroupLayout.Alignment.TRAILING))
                    .addComponent(RbErrata))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.TRAILING)
                    .addComponent(label2, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(CbTipo, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.TRAILING)
                    .addComponent(CbDelegado, javax.swing.GroupLayout.PREFERRED_SIZE, 30, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label16, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.TRAILING)
                    .addComponent(CbDelegSolicitante, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label15, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.TRAILING)
                    .addComponent(CbDelegLaudo, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label17, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(label18, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(CbDocumento, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(EdDocumento, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, 26, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel6Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(label19, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(CbProcedimento, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(EdProcedimento, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, 26, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
        );

        jPanel2.setBackground(new java.awt.Color(152, 205, 215));
        jPanel2.setBorder(javax.swing.BorderFactory.createBevelBorder(javax.swing.border.BevelBorder.RAISED));
        jPanel2.setMaximumSize(new java.awt.Dimension(600, 25));
        jPanel2.setMinimumSize(new java.awt.Dimension(600, 25));
        jPanel2.setPreferredSize(new java.awt.Dimension(600, 25));
        jPanel2.setRequestFocusEnabled(false);

        jPanel7.setBackground(new java.awt.Color(152, 205, 215));
        jPanel7.setBorder(javax.swing.BorderFactory.createEtchedBorder());
        jPanel7.setMaximumSize(new java.awt.Dimension(465, 289));
        jPanel7.setMinimumSize(new java.awt.Dimension(465, 289));
        jPanel7.setPreferredSize(new java.awt.Dimension(465, 289));

        label4.setText("Local");

        label30.setText("Vítima");

        label32.setText("Objetos:");

        EdEndereco.setColumns(20);
        EdEndereco.setRows(5);
        EdEndereco.setMaximumSize(new java.awt.Dimension(245, 84));
        EdEndereco.setMinimumSize(new java.awt.Dimension(245, 84));
        EdEndereco.setPreferredSize(new java.awt.Dimension(245, 84));
        EdEndereco.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdEnderecoKeyReleased(evt);
            }
        });
        jScrollPane8.setViewportView(EdEndereco);

        EdObservacao.setColumns(20);
        EdObservacao.setRows(5);
        EdObservacao.setMaximumSize(new java.awt.Dimension(245, 84));
        EdObservacao.setMinimumSize(new java.awt.Dimension(245, 84));
        EdObservacao.setPreferredSize(new java.awt.Dimension(245, 84));
        EdObservacao.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdObservacaoKeyReleased(evt);
            }
        });
        jScrollPane2.setViewportView(EdObservacao);

        EdObjetos.setColumns(20);
        EdObjetos.setRows(5);
        EdObjetos.setMaximumSize(new java.awt.Dimension(245, 84));
        EdObjetos.setMinimumSize(new java.awt.Dimension(245, 84));
        EdObjetos.setName(""); // NOI18N
        jScrollPane4.setViewportView(EdObjetos);

        label33.setText("Obs.:");

        javax.swing.GroupLayout jPanel7Layout = new javax.swing.GroupLayout(jPanel7);
        jPanel7.setLayout(jPanel7Layout);
        jPanel7Layout.setHorizontalGroup(
            jPanel7Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(javax.swing.GroupLayout.Alignment.TRAILING, jPanel7Layout.createSequentialGroup()
                .addContainerGap()
                .addGroup(jPanel7Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(label4, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label33, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label32, javax.swing.GroupLayout.PREFERRED_SIZE, 50, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(label30, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel7Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING, false)
                    .addComponent(jScrollPane8, javax.swing.GroupLayout.DEFAULT_SIZE, 319, Short.MAX_VALUE)
                    .addComponent(jScrollPane2)
                    .addComponent(jScrollPane4))
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
        );
        jPanel7Layout.setVerticalGroup(
            jPanel7Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel7Layout.createSequentialGroup()
                .addGroup(jPanel7Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel7Layout.createSequentialGroup()
                        .addContainerGap()
                        .addComponent(label4, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addGap(87, 87, 87)
                        .addComponent(label33, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addGap(1, 1, 1)
                        .addComponent(label30, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
                    .addGroup(jPanel7Layout.createSequentialGroup()
                        .addComponent(jScrollPane8)
                        .addGap(10, 10, 10)
                        .addComponent(jScrollPane2, javax.swing.GroupLayout.PREFERRED_SIZE, 78, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)))
                .addGroup(jPanel7Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(label32, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(jScrollPane4, javax.swing.GroupLayout.PREFERRED_SIZE, 99, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addContainerGap())
        );

        javax.swing.GroupLayout jPanel2Layout = new javax.swing.GroupLayout(jPanel2);
        jPanel2.setLayout(jPanel2Layout);
        jPanel2Layout.setHorizontalGroup(
            jPanel2Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel2Layout.createSequentialGroup()
                .addContainerGap()
                .addComponent(jPanel7, javax.swing.GroupLayout.PREFERRED_SIZE, 451, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
        );
        jPanel2Layout.setVerticalGroup(
            jPanel2Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addComponent(jPanel7, javax.swing.GroupLayout.DEFAULT_SIZE, 324, Short.MAX_VALUE)
        );

        ch10.setLabel("Ver 15 últimas finalizadas");
        ch10.addItemListener(new java.awt.event.ItemListener() {
            public void itemStateChanged(java.awt.event.ItemEvent evt) {
                ch10ItemStateChanged(evt);
            }
        });

        javax.swing.GroupLayout jPanel4Layout = new javax.swing.GroupLayout(jPanel4);
        jPanel4.setLayout(jPanel4Layout);
        jPanel4Layout.setHorizontalGroup(
            jPanel4Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel4Layout.createSequentialGroup()
                .addContainerGap()
                .addComponent(jPanel6, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel4Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(jPanel8, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(ch10, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(jPanel2, javax.swing.GroupLayout.PREFERRED_SIZE, 443, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
        );
        jPanel4Layout.setVerticalGroup(
            jPanel4Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addComponent(jPanel2, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.DEFAULT_SIZE, 328, Short.MAX_VALUE)
            .addGroup(jPanel4Layout.createSequentialGroup()
                .addContainerGap(8, Short.MAX_VALUE)
                .addGroup(jPanel4Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel4Layout.createSequentialGroup()
                        .addComponent(jPanel8, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addComponent(ch10, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                    .addComponent(jPanel6, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addContainerGap(8, Short.MAX_VALUE))
        );

        jPanel5.setBackground(new java.awt.Color(0, 66, 88));
        jPanel5.setBorder(javax.swing.BorderFactory.createBevelBorder(javax.swing.border.BevelBorder.RAISED));
        jPanel5.setToolTipText("");
        jPanel5.setMaximumSize(new java.awt.Dimension(110, 290));
        jPanel5.setMinimumSize(new java.awt.Dimension(110, 290));
        jPanel5.setName(""); // NOI18N
        jPanel5.setPreferredSize(new java.awt.Dimension(110, 290));
        jPanel5.setVerifyInputWhenFocusTarget(false);

        jPanel9.setBackground(new java.awt.Color(0, 66, 88));

        Btgravar.setBackground(new java.awt.Color(82, 134, 138));
        Btgravar.setText("Gravar");
        Btgravar.setHorizontalTextPosition(javax.swing.SwingConstants.CENTER);
        Btgravar.setMaximumSize(new java.awt.Dimension(85, 22));
        Btgravar.setMinimumSize(new java.awt.Dimension(85, 22));
        Btgravar.setName(""); // NOI18N
        Btgravar.setPreferredSize(new java.awt.Dimension(85, 22));
        Btgravar.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                BtgravarActionPerformed(evt);
            }
        });

        BtLaudo.setBackground(new java.awt.Color(82, 134, 138));
        BtLaudo.setText("Laudo");
        BtLaudo.setHorizontalTextPosition(javax.swing.SwingConstants.CENTER);
        BtLaudo.setMaximumSize(new java.awt.Dimension(85, 22));
        BtLaudo.setMinimumSize(new java.awt.Dimension(85, 22));
        BtLaudo.setName(""); // NOI18N
        BtLaudo.setPreferredSize(new java.awt.Dimension(85, 22));
        BtLaudo.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                BtLaudoActionPerformed(evt);
            }
        });

        btdiretorio.setBackground(new java.awt.Color(82, 134, 138));
        btdiretorio.setText("Diretório");
        btdiretorio.setHorizontalTextPosition(javax.swing.SwingConstants.CENTER);
        btdiretorio.setMaximumSize(new java.awt.Dimension(85, 22));
        btdiretorio.setMinimumSize(new java.awt.Dimension(85, 22));
        btdiretorio.setName(""); // NOI18N
        btdiretorio.setPreferredSize(new java.awt.Dimension(85, 22));
        btdiretorio.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                btdiretorioActionPerformed(evt);
            }
        });

        BtObjeto.setBackground(new java.awt.Color(82, 134, 138));
        BtObjeto.setText("Objetos");
        BtObjeto.setHorizontalTextPosition(javax.swing.SwingConstants.CENTER);
        BtObjeto.setMaximumSize(new java.awt.Dimension(85, 22));
        BtObjeto.setMinimumSize(new java.awt.Dimension(85, 22));
        BtObjeto.setName(""); // NOI18N
        BtObjeto.setPreferredSize(new java.awt.Dimension(85, 22));
        BtObjeto.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                BtObjetoActionPerformed(evt);
            }
        });

        BtVeiculo.setBackground(new java.awt.Color(82, 134, 138));
        BtVeiculo.setText("Veículos");
        BtVeiculo.setHorizontalTextPosition(javax.swing.SwingConstants.CENTER);
        BtVeiculo.setMaximumSize(new java.awt.Dimension(85, 22));
        BtVeiculo.setMinimumSize(new java.awt.Dimension(85, 22));
        BtVeiculo.setName(""); // NOI18N
        BtVeiculo.setPreferredSize(new java.awt.Dimension(85, 22));
        BtVeiculo.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                BtVeiculoActionPerformed(evt);
            }
        });

        btlocalizar.setBackground(new java.awt.Color(82, 134, 138));
        btlocalizar.setText("Localizar");
        btlocalizar.setHorizontalTextPosition(javax.swing.SwingConstants.CENTER);
        btlocalizar.setMaximumSize(new java.awt.Dimension(85, 22));
        btlocalizar.setMinimumSize(new java.awt.Dimension(85, 22));
        btlocalizar.setName(""); // NOI18N
        btlocalizar.setPreferredSize(new java.awt.Dimension(85, 22));
        btlocalizar.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                btlocalizarActionPerformed(evt);
            }
        });

        jButton1.setBackground(new java.awt.Color(82, 134, 138));
        jButton1.setText(" Demanda");
        jButton1.setHorizontalTextPosition(javax.swing.SwingConstants.CENTER);
        jButton1.setMaximumSize(new java.awt.Dimension(85, 22));
        jButton1.setMinimumSize(new java.awt.Dimension(85, 22));
        jButton1.setPreferredSize(new java.awt.Dimension(85, 22));
        jButton1.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jButton1ActionPerformed(evt);
            }
        });

        javax.swing.GroupLayout jPanel9Layout = new javax.swing.GroupLayout(jPanel9);
        jPanel9.setLayout(jPanel9Layout);
        jPanel9Layout.setHorizontalGroup(
            jPanel9Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel9Layout.createSequentialGroup()
                .addGap(6, 6, 6)
                .addComponent(BtVeiculo, javax.swing.GroupLayout.PREFERRED_SIZE, 90, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
            .addGroup(jPanel9Layout.createSequentialGroup()
                .addContainerGap()
                .addGroup(jPanel9Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.TRAILING)
                    .addComponent(jButton1, javax.swing.GroupLayout.Alignment.LEADING, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                    .addComponent(btlocalizar, javax.swing.GroupLayout.Alignment.LEADING, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                    .addComponent(BtObjeto, javax.swing.GroupLayout.Alignment.LEADING, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                    .addComponent(btdiretorio, javax.swing.GroupLayout.Alignment.LEADING, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                    .addComponent(BtLaudo, javax.swing.GroupLayout.Alignment.LEADING, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                    .addComponent(Btgravar, javax.swing.GroupLayout.Alignment.LEADING, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
                .addContainerGap())
        );
        jPanel9Layout.setVerticalGroup(
            jPanel9Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel9Layout.createSequentialGroup()
                .addComponent(Btgravar, javax.swing.GroupLayout.PREFERRED_SIZE, 22, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(BtLaudo, javax.swing.GroupLayout.PREFERRED_SIZE, 22, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(btdiretorio, javax.swing.GroupLayout.PREFERRED_SIZE, 22, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(BtObjeto, javax.swing.GroupLayout.PREFERRED_SIZE, 22, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(BtVeiculo, javax.swing.GroupLayout.PREFERRED_SIZE, 22, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(btlocalizar, javax.swing.GroupLayout.PREFERRED_SIZE, 22, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(jButton1, javax.swing.GroupLayout.PREFERRED_SIZE, 22, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addGap(0, 0, Short.MAX_VALUE))
        );

        javax.swing.GroupLayout jPanel5Layout = new javax.swing.GroupLayout(jPanel5);
        jPanel5.setLayout(jPanel5Layout);
        jPanel5Layout.setHorizontalGroup(
            jPanel5Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(javax.swing.GroupLayout.Alignment.TRAILING, jPanel5Layout.createSequentialGroup()
                .addContainerGap(11, Short.MAX_VALUE)
                .addComponent(jPanel9, javax.swing.GroupLayout.PREFERRED_SIZE, 100, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addContainerGap())
        );
        jPanel5Layout.setVerticalGroup(
            jPanel5Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel5Layout.createSequentialGroup()
                .addContainerGap()
                .addComponent(jPanel9, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
        );

        tabdemanda.setBorder(javax.swing.BorderFactory.createBevelBorder(javax.swing.border.BevelBorder.RAISED));
        tabdemanda.setModel(new javax.swing.table.DefaultTableModel(
            new Object [][] {

            },
            new String [] {
                "demanda", "Tipo", "Local", "Delegado", "Delegacia", "Receb. ICrim", "Ord"
            }
        ));
        tabdemanda.setGridColor(new java.awt.Color(204, 204, 204));
        tabdemanda.setMaximumSize(new java.awt.Dimension(450, 0));
        tabdemanda.setMinimumSize(new java.awt.Dimension(450, 0));
        tabdemanda.setSelectionBackground(new java.awt.Color(0, 88, 66));
        tabdemanda.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                tabdemandaFocusGained(evt);
            }
            public void focusLost(java.awt.event.FocusEvent evt) {
                tabdemandaFocusLost(evt);
            }
        });
        tabdemanda.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                tabdemandaMouseClicked(evt);
            }
        });
        tabdemanda.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyPressed(java.awt.event.KeyEvent evt) {
                tabdemandaKeyPressed(evt);
            }
            public void keyReleased(java.awt.event.KeyEvent evt) {
                tabdemandaKeyReleased(evt);
            }
        });
        jScrollPane1.setViewportView(tabdemanda);

        javax.swing.GroupLayout jPanel01Layout = new javax.swing.GroupLayout(jPanel01);
        jPanel01.setLayout(jPanel01Layout);
        jPanel01Layout.setHorizontalGroup(
            jPanel01Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel01Layout.createSequentialGroup()
                .addGroup(jPanel01Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel01Layout.createSequentialGroup()
                        .addContainerGap()
                        .addComponent(jPanel5, javax.swing.GroupLayout.PREFERRED_SIZE, 121, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addComponent(jPanel4, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
                    .addComponent(jScrollPane1, javax.swing.GroupLayout.DEFAULT_SIZE, 1311, Short.MAX_VALUE))
                .addContainerGap())
        );
        jPanel01Layout.setVerticalGroup(
            jPanel01Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel01Layout.createSequentialGroup()
                .addContainerGap()
                .addGroup(jPanel01Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING, false)
                    .addComponent(jPanel4, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                    .addComponent(jPanel5, javax.swing.GroupLayout.DEFAULT_SIZE, 332, Short.MAX_VALUE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(jScrollPane1, javax.swing.GroupLayout.DEFAULT_SIZE, 263, Short.MAX_VALUE)
                .addContainerGap())
        );

        TabLaudo.addTab("Dados da demanda", jPanel01);

        jPanel3.setBackground(new java.awt.Color(0, 66, 88));
        jPanel3.setMaximumSize(new java.awt.Dimension(1361, 623));
        jPanel3.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                jPanel3FocusGained(evt);
            }
        });

        tbveiculo.setModel(new javax.swing.table.DefaultTableModel(
            new Object [][] {
                {null, null},
                {null, null},
                {null, null},
                {null, null}
            },
            new String [] {
                "", ""
            }
        ));
        jScrollPane5.setViewportView(tbveiculo);
        if (tbveiculo.getColumnModel().getColumnCount() > 0) {
            tbveiculo.getColumnModel().getColumn(0).setMinWidth(40);
            tbveiculo.getColumnModel().getColumn(0).setPreferredWidth(40);
            tbveiculo.getColumnModel().getColumn(0).setMaxWidth(40);
        }

        panel1.setBackground(new java.awt.Color(0, 66, 88));
        panel1.setCursor(new java.awt.Cursor(java.awt.Cursor.DEFAULT_CURSOR));
        panel1.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                panel1MouseClicked(evt);
            }
            public void mouseReleased(java.awt.event.MouseEvent evt) {
                panel1MouseReleased(evt);
            }
        });

        bg1.add(Rd10);
        Rd10.setForeground(new java.awt.Color(255, 255, 255));
        Rd10.setText("jRadioButton2");
        Rd10.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd8);
        Rd8.setForeground(new java.awt.Color(255, 255, 255));
        Rd8.setText("jRadioButton2");
        Rd8.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd9);
        Rd9.setForeground(new java.awt.Color(255, 255, 255));
        Rd9.setText("jRadioButton2");
        Rd9.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd7);
        Rd7.setForeground(new java.awt.Color(255, 255, 255));
        Rd7.setText("jRadioButton2");
        Rd7.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd6);
        Rd6.setForeground(new java.awt.Color(255, 255, 255));
        Rd6.setText("jRadioButton2");
        Rd6.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd5);
        Rd5.setForeground(new java.awt.Color(255, 255, 255));
        Rd5.setText("jRadioButton2");
        Rd5.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd4);
        Rd4.setForeground(new java.awt.Color(255, 255, 255));
        Rd4.setText("jRadioButton2");
        Rd4.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd3);
        Rd3.setForeground(new java.awt.Color(255, 255, 255));
        Rd3.setText("jRadioButton2");
        Rd3.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd2);
        Rd2.setForeground(new java.awt.Color(255, 255, 255));
        Rd2.setText("jRadioButton2");
        Rd2.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd1);
        Rd1.setForeground(new java.awt.Color(255, 255, 255));
        Rd1.setText("jRadioButton1");
        Rd1.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd11);
        Rd11.setForeground(new java.awt.Color(255, 255, 255));
        Rd11.setText("jRadioButton2");
        Rd11.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd12);
        Rd12.setForeground(new java.awt.Color(255, 255, 255));
        Rd12.setText("jRadioButton2");
        Rd12.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd13);
        Rd13.setForeground(new java.awt.Color(255, 255, 255));
        Rd13.setText("jRadioButton2");
        Rd13.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd14);
        Rd14.setForeground(new java.awt.Color(255, 255, 255));
        Rd14.setText("jRadioButton2");
        Rd14.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd15);
        Rd15.setForeground(new java.awt.Color(255, 255, 255));
        Rd15.setText("jRadioButton2");
        Rd15.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        bg1.add(Rd16);
        Rd16.setForeground(new java.awt.Color(255, 255, 255));
        Rd16.setText("jRadioButton2");
        Rd16.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                rdGenericoActionPerformed(evt);
            }
        });

        javax.swing.GroupLayout panel1Layout = new javax.swing.GroupLayout(panel1);
        panel1.setLayout(panel1Layout);
        panel1Layout.setHorizontalGroup(
            panel1Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(panel1Layout.createSequentialGroup()
                .addContainerGap()
                .addGroup(panel1Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(Rd10)
                    .addComponent(Rd8)
                    .addComponent(Rd9)
                    .addComponent(Rd7)
                    .addComponent(Rd6)
                    .addComponent(Rd5)
                    .addComponent(Rd4)
                    .addComponent(Rd1)
                    .addComponent(Rd11)
                    .addComponent(Rd12)
                    .addComponent(Rd13)
                    .addComponent(Rd14)
                    .addComponent(Rd15)
                    .addComponent(Rd16)
                    .addComponent(Rd3)
                    .addComponent(Rd2))
                .addContainerGap(155, Short.MAX_VALUE))
        );
        panel1Layout.setVerticalGroup(
            panel1Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(javax.swing.GroupLayout.Alignment.TRAILING, panel1Layout.createSequentialGroup()
                .addComponent(Rd1)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd2)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd3)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd4)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd5)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd6)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd7)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd8)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd9)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd10)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd11)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd12)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd13)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd14)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd15)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(Rd16)
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE))
        );

        tabpergunta2.setBorder(javax.swing.BorderFactory.createBevelBorder(javax.swing.border.BevelBorder.RAISED));
        tabpergunta2.setModel(new javax.swing.table.DefaultTableModel(
            new Object [][] {

            },
            new String [] {
                "ord", "Pergunta", "Resposta"
            }
        ) {
            boolean[] canEdit = new boolean [] {
                false, false, false
            };

            public boolean isCellEditable(int rowIndex, int columnIndex) {
                return canEdit [columnIndex];
            }
        });
        tabpergunta2.setGridColor(new java.awt.Color(204, 204, 204));
        tabpergunta2.setMaximumSize(new java.awt.Dimension(300, 0));
        tabpergunta2.addFocusListener(new java.awt.event.FocusAdapter() {
            public void focusGained(java.awt.event.FocusEvent evt) {
                tabpergunta2FocusGained(evt);
            }
            public void focusLost(java.awt.event.FocusEvent evt) {
                tabpergunta2FocusLost(evt);
            }
        });
        tabpergunta2.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                tabpergunta2MouseClicked(evt);
            }
        });
        tabpergunta2.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyPressed(java.awt.event.KeyEvent evt) {
                tabpergunta2KeyPressed(evt);
            }
            public void keyReleased(java.awt.event.KeyEvent evt) {
                tabpergunta2KeyReleased(evt);
            }
        });
        jScrollPane7.setViewportView(tabpergunta2);

        btpergunta.setBackground(new java.awt.Color(82, 134, 138));
        btpergunta.setForeground(new java.awt.Color(255, 255, 255));
        btpergunta.setText("Perguntas");
        btpergunta.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                btperguntaActionPerformed(evt);
            }
        });

        EdDescricao.setFont(new java.awt.Font("Arial", 0, 16)); // NOI18N
        EdDescricao.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdDescricaoKeyReleased(evt);
            }
        });
        jScrollPane3.setViewportView(EdDescricao);

        btdiretorio1.setBackground(new java.awt.Color(82, 134, 138));
        btdiretorio1.setText("Diretório");
        btdiretorio1.setMaximumSize(new java.awt.Dimension(85, 22));
        btdiretorio1.setMinimumSize(new java.awt.Dimension(85, 22));
        btdiretorio1.setName(""); // NOI18N
        btdiretorio1.setPreferredSize(new java.awt.Dimension(85, 22));
        btdiretorio1.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                btdiretorio1ActionPerformed(evt);
            }
        });

        btAlterarItem.setBackground(new java.awt.Color(82, 134, 138));
        btAlterarItem.setText("Alterar");
        btAlterarItem.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                btAlterarItemActionPerformed(evt);
            }
        });

        javax.swing.GroupLayout jPanel3Layout = new javax.swing.GroupLayout(jPanel3);
        jPanel3.setLayout(jPanel3Layout);
        jPanel3Layout.setHorizontalGroup(
            jPanel3Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel3Layout.createSequentialGroup()
                .addGap(0, 0, Short.MAX_VALUE)
                .addGroup(jPanel3Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(btpergunta, javax.swing.GroupLayout.Alignment.TRAILING)
                    .addComponent(jScrollPane3, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, 1021, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(jScrollPane7, javax.swing.GroupLayout.Alignment.TRAILING, javax.swing.GroupLayout.PREFERRED_SIZE, 1026, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel3Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel3Layout.createSequentialGroup()
                        .addComponent(btAlterarItem, javax.swing.GroupLayout.PREFERRED_SIZE, 80, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addGap(46, 46, 46)
                        .addComponent(btdiretorio1, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                    .addComponent(panel1, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(jScrollPane5, javax.swing.GroupLayout.PREFERRED_SIZE, 251, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addContainerGap(26, Short.MAX_VALUE))
        );
        jPanel3Layout.setVerticalGroup(
            jPanel3Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanel3Layout.createSequentialGroup()
                .addContainerGap()
                .addGroup(jPanel3Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(jPanel3Layout.createSequentialGroup()
                        .addGroup(jPanel3Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.BASELINE)
                            .addComponent(btdiretorio1, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                            .addComponent(btAlterarItem, javax.swing.GroupLayout.PREFERRED_SIZE, 22, javax.swing.GroupLayout.PREFERRED_SIZE))
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addComponent(panel1, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                    .addGroup(jPanel3Layout.createSequentialGroup()
                        .addComponent(jScrollPane3, javax.swing.GroupLayout.PREFERRED_SIZE, 323, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addComponent(btpergunta, javax.swing.GroupLayout.PREFERRED_SIZE, 27, javax.swing.GroupLayout.PREFERRED_SIZE)))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(jPanel3Layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(jScrollPane7, javax.swing.GroupLayout.DEFAULT_SIZE, 125, Short.MAX_VALUE)
                    .addComponent(jScrollPane5, javax.swing.GroupLayout.DEFAULT_SIZE, 125, Short.MAX_VALUE))
                .addGap(12, 12, 12))
        );

        TabLaudo.addTab("Item do Laudo", jPanel3);

        jMenuBar1.setBackground(new java.awt.Color(0, 66, 88));

        jMenu2.setBackground(new java.awt.Color(0, 66, 88));
        jMenu2.setText("Cadastrar");

        jMenuItem2.setText("Tipos de Demanda");
        jMenuItem2.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jMenuItem2ActionPerformed(evt);
            }
        });
        jMenu2.add(jMenuItem2);

        jMenuItem4.setText("Tipos de ìtens");
        jMenuItem4.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jMenuItem4ActionPerformed(evt);
            }
        });
        jMenu2.add(jMenuItem4);

        jMenuItem3.setText("Requisitante");
        jMenuItem3.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jMenuItem3ActionPerformed(evt);
            }
        });
        jMenu2.add(jMenuItem3);

        jMenuItem5.setText("Órgao Requisitante");
        jMenuItem5.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jMenuItem5ActionPerformed(evt);
            }
        });
        jMenu2.add(jMenuItem5);

        jMenuItem6.setText("Usuário");
        jMenuItem6.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jMenuItem6ActionPerformed(evt);
            }
        });
        jMenu2.add(jMenuItem6);

        jMenuItem9.setText("Item da Demanda");
        jMenuItem9.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jMenuItem9ActionPerformed(evt);
            }
        });
        jMenu2.add(jMenuItem9);

        jMenuBar1.add(jMenu2);

        jMenu6.setText("Importar");

        jMenuItem7.setText("Demanda");
        jMenuItem7.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jMenuItem7ActionPerformed(evt);
            }
        });
        jMenu6.add(jMenuItem7);

        jMenuItem8.setText("Sistema");
        jMenuItem8.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                jMenuItem8ActionPerformed(evt);
            }
        });
        jMenu6.add(jMenuItem8);

        jMenuBar1.add(jMenu6);

        setJMenuBar(jMenuBar1);

        javax.swing.GroupLayout layout = new javax.swing.GroupLayout(getContentPane());
        getContentPane().setLayout(layout);
        layout.setHorizontalGroup(
            layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(javax.swing.GroupLayout.Alignment.TRAILING, layout.createSequentialGroup()
                .addContainerGap()
                .addComponent(TabLaudo, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                .addContainerGap())
        );
        layout.setVerticalGroup(
            layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(layout.createSequentialGroup()
                .addComponent(TabLaudo, javax.swing.GroupLayout.DEFAULT_SIZE, 652, Short.MAX_VALUE)
                .addContainerGap())
        );

        TabLaudo.getAccessibleContext().setAccessibleDescription("");

        setSize(new java.awt.Dimension(1349, 689));
        setLocationRelativeTo(null);
    }// </editor-fold>//GEN-END:initComponents
private static final long serialVersionUID = 1L;
//Variaveis com as cores…/
    private Color whiteColor = new Color(254, 254, 254);
    private Color alternateColor = new Color(204, 204, 204);
    private Color selectedColor = new Color(61, 128, 223);

    public Component getTableCellRendererComponent(JTable table, Object value, boolean selecionado, boolean hasFocus, int row, int column) {

//	super.getTableCellRendererComponent(table, value, selecionado, hasFocus,row, column);

        /*Cor de fundo*/
        Color bg;
        /*Quando selecionado a linha seta as cores */
        if (hasFocus) {
            bg = selectedColor;
            setBackground(bg);
            setForeground(selecionado ? Color.white : Color.black);
        } /*Quando não selecionado e o resultado do valor = 0, a linha seta as cores */ else if (!selecionado) {
            bg = (row % 2 == 0 ? alternateColor : whiteColor);
            /*Quando não selecionado e o resultado do valor = 0, a linha seta as cores */
        } else {
            bg = selectedColor;
            setBackground(bg);
            setForeground(selecionado ? Color.white : Color.black);
        }
        return this;
    }
    private void BtAlterar11ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_BtAlterar11ActionPerformed
        // TODO add your handling code here:    
    }
//GEN-LAST:event_BtAlterar11ActionPerformed
    private void preencher() throws SQLException, IOException {
        label32.setText("Objetos");
        VeiculosDAO vdao = new VeiculosDAO();
        BtObjeto.setVisible(false);
        String dematual;
        BtVeiculo.setVisible(false);
        BtObjeto.setVisible(false);

        if (EdDemanda.getText().length() > 0) {
            EdObjetos.setText("");
            DemandaDAO ddao = new DemandaDAO();
            Demanda dem = new Demanda();
            ObjetoDAO odao = new ObjetoDAO();
            jScrollPane5.setVisible(false);
            dem = ddao.readForDesc(EdDemanda.getText());
            if (!dem.getDemanda().equals("000000000")) {
                Btgravar.setText("Alterar");
                setor = "";
                preenchercb();
                EdDemanda.setText(dem.getDemanda());
                TipoDAO tipdao = new TipoDAO();
                DelegaciaDAO deldao = new DelegaciaDAO();
                DelegadoDAO delta = new DelegadoDAO();
                DocumentoDAO docdao = new DocumentoDAO();
                ProcedimentoDAO proc = new ProcedimentoDAO();
                EdEndereco.setText(dem.getEndereco());
                EdDocumento.setText(dem.getDocumento());
                CbTipo.setSelectedIndex(tipdao.buscar(dem.getTipo())); //ok
                setCtipo(dem.getTipo());
                Ftipo.tipocod = getCtipo();
                CbProcedimento.setSelectedIndex(proc.buscar(dem.getTipoproc()));//ok
                CbDelegSolicitante.setSelectedIndex(deldao.buscar(dem.getDelegRequisitante()));//ok
                CbDelegLaudo.setSelectedIndex(deldao.buscar(dem.getDelegLaudo()));//ok
                CbDocumento.setSelectedIndex(docdao.buscar(dem.getTipodoc()));
                CbProcedimento.setSelectedIndex(proc.buscar(dem.getTipoproc()));//ok
                CbDelegado.setSelectedIndex(delta.buscar(dem.getDelegado()));
                EdDtdocumento.setText(dem.getDtdocumento());
                EdDtPericia.setText(dem.getDtatendimento());
                EdDtRecebidoIC.setText(dem.getDtrecebimento());
                String entrega = dem.getDtEntrega();
                EdDtEntrega.setText(entrega);
                EdProcedimento.setText(dem.getProcedimento());
                EdObservacao.setText(dem.getObservacao());
                RbAtendimento.setSelected(dem.getAtendimento());
                RbCobranca.setSelected(dem.isCobranca());
                EdObservacao.setText(dem.getObservacao());
                //String anoentrega = EdDtEntrega.getText().substring(6, 10);
                funcao.processarDiretorios(EdDtEntrega.getText(), EdDtPericia.getText());

                //EdLacre.setText(dem.getLacre() + "");
                TabLaudo.setEnabledAt(1, true);
                if (dem.getConcluido()) {//Se getconcluido for verdadeiro é informação técnica
                    RbIt.setSelected(true);
                } else {
                    RbLaudo.setSelected(true);
                }
                laudo = dem.getConcluido();
                tipoatual = dem.getTipo();

                BtLaudo.setVisible(true);
                int cont1 = 1;
                this.setTitle("Sistema de Elaboração de Laudo (Demanda " + TelaInicial.Coddemanda + ")");

                RelTipoItemDAO rdao = new RelTipoItemDAO();
                //    DemandaDAO dao = new DemandaDAO();
                TipoDAO tdao = new TipoDAO();
                boolean primeiro = true;
                DescricaoDAO descDao = new DescricaoDAO();
                Descricao desc = new Descricao();
                RelTipoItemDAO rel = new RelTipoItemDAO();
                for (RelTipoItem r : rel.itemimprimir(Coddemanda)) {
                    if ((r.getNumitem() > 499) && (r.getNumitem() < 550)) {
                        BtObjeto.setVisible(true);
                        for (Objeto d : odao.readForDesc(TelaInicial.getCoddemanda())) {
                            if (d.getObjeto().length() > 71) {
                                EdObjetos.setText(EdObjetos.getText() + ("Obj. " + ("0" + (cont1)).substring(("0" + (cont1)).length() - 2, ("0" + (cont1)).length()) + " - " + d.getQuantidade() + "  " + d.getObjeto()).substring(0, 70) + "...\n");
                            } else {
                                EdObjetos.setText(EdObjetos.getText() + "Obj. " + ("0" + (cont1)).substring(("0" + (cont1)).length() - 2, ("0" + (cont1)).length()) + " - " + d.getQuantidade() + "  " + d.getObjeto() + "\n");
                            }
                            cont1++;
                        }
                    }

                    if ((r.getNumitem() > 249) && (r.getNumitem() < 300)) {
                        BtVeiculo.setVisible(true);
                        jScrollPane5.setVisible(true);
                        DefaultTableModel modelov = (DefaultTableModel) tbveiculo.getModel();
                        modelov.setNumRows(0);
                        VeiculosDAO dao = new VeiculosDAO();
                        pont = 1;
                        String plc = "";

                        if (dao.listar(Coddemanda) != null) {
                            label32.setText("Veículos");
                            for (Veiculos v : dao.listar(Coddemanda)) {
                                String cont2 = "";
                                if (pont < 10) {
                                    cont2 = "V0" + pont + " - ";
                                } else {
                                    cont2 = "V" + pont + " - ";
                                }
                                EdObjetos.setText(EdObjetos.getText() + cont2 + v.getPlaca() + " - " + v.getDescricao() + "\n");
                                if (!plc.equals(v.getPlaca())) {
                                    plc = v.getPlaca();
                                    modelov.addRow(new Object[]{
                                        "V" + pont++,
                                        v.getTipo() + " " + v.getDescricao() + ",placa " + v.getPlaca()
                                    });
                                }
                            }
                        }
                    }

                }
                int I = 0;
                //Inicializar Radiobottons
                Enumeration<AbstractButton> botoes = bg1.getElements();

                while (botoes.hasMoreElements()) {
                    AbstractButton botao = botoes.nextElement();
                    botao.setVisible(false);
                    botao.setText("");
                    botao.setForeground(new Color(255, 255, 255));
                    botao.setEnabled(false);
                };

                String procu = "";

                if (!RbLaudo.isSelected()) {
                    String espaco = "";
                    for (RelTipoItem r : rel.itemimprimir(EdDemanda.getText())) {
                        Rd1.setText(espaco + r.getNumerador() + " - " + r.getDescitem());
                        Rd1.setVisible(true);
                        Rd1.setSelected(true);
                        setCitem(r.getNumitem());
                        desc.setOrdem(r.getOrdem());
                        textoradio = r.getNumerador() + " - " + r.getDescitem();
                        EdDescricao.setText(r.getTexto());
                        break;
                    }
                } else {
                    String numero = "";
                    String espaco = "";
                    for (RelTipoItem r : rel.itemimprimir(EdDemanda.getText())) {
                        espaco = "";
                        for (int i = 0; i <= r.getNumerador().length(); i++) {
                            espaco = espaco + "  ";
                        }
                        if (r.getTexto() == null) {
                            r.setTexto("");
                        }
                        espaco = espaco.substring(2);

                        List<JRadioButton> listaRadios = Arrays.asList(Rd1, Rd2, Rd3, Rd4, Rd5, Rd6, Rd7, Rd8, Rd9, Rd10, Rd11, Rd12, Rd13, Rd14, Rd15, Rd16/*... até o 16*/);

                        if (numero != r.getNumerador()) {
                            numero = r.getNumerador();
                            int indice = I++; // Incrementa e usa o valor para a lista (lembrando que lista começa em 0)

                            if (indice >= 0 && indice < listaRadios.size()) {
                                JRadioButton rdAtual = listaRadios.get(indice);

                                // 1. Define o Texto (com ou sem checkmark)
                                String sufixo = r.getTexto().equals("") ? "" : " ✔";
                                rdAtual.setText(espaco + r.getNumerador() + " - " + r.getDescitem() + sufixo);

                                // 2. Define Visibilidade e Habilitação
                                rdAtual.setVisible(true);
                                rdAtual.setEnabled(r.isEditavel());

                                // Se não for editável, aplica a cor cinza (como você fez nos cases 2 a 16)
                                if (!r.isEditavel()) {
                                    rdAtual.setForeground(new Color(100, 100, 110));
                                }

                                // 3. Configurações específicas do primeiro item (Case 1 antigo)
                                if (indice == 0) {
                                    EdDescricao.setText(r.getTexto());
                                    rdAtual.setSelected(true);
                                    setCitem(r.getNumitem());
                                    desc.setOrdem(r.getOrdem());
                                    textoradio = r.getNumerador() + " - " + r.getDescitem();
                                }
                            }
                            rd2 = I;
                        }
                    }
                }
                procu = procu.replaceAll(" ✔", "");
                String texto = "";
                for (RelTipoItem r2 : rel.leritem(EdDemanda.getText())) {
                    texto = texto + r2.getDescricao();
                    desc.setOrdem(r2.getOrdem());
                }

                if (CbTipo.getSelectedIndex() != 0) {
                    String nome = CbTipo.getSelectedItem().toString();
                    String nome2 = nome.substring(nome.indexOf("(") + 1, nome.indexOf(")"));
                    nome = CbTipo.getSelectedItem().toString().substring(0, nome.indexOf(" ("));
                    for (RelTipoItem tt : rel.leritem2(Coddemanda)) {
                        if ((tt.getNumitem() > 499) && (tt.getNumitem() < 550)) {
                            BtObjeto.setVisible(true);
                        }
                        if ((tt.getNumitem() > 249) && (tt.getNumitem() < 300)) {
                            tbveiculo.setVisible(true);
                            DefaultTableModel modelov = (DefaultTableModel) tbveiculo.getModel();
                            modelov.setNumRows(0);
                            VeiculosDAO dao = new VeiculosDAO();
                            pont = 1;
                            String plc = "";
                            if (dao.listar(Coddemanda) != null) {
                                for (Veiculos v : dao.listar(Coddemanda)) {
                                    if (plc != v.getPlaca().intern()) {
                                        plc = v.getPlaca();
                                        modelov.addRow(new Object[]{
                                            "V" + pont++,
                                            v.getTipo() + " " + v.getDescricao() + ", placa " + v.getPlaca()
                                        });
                                    }
                                }
                            }
                        }
                    }
                }
                //BtNovo.setVisible(true);
                DefaultTableModel modelo2 = (DefaultTableModel) tabpergunta2.getModel();
                modelo2.setNumRows(0);
                ModPerguntaDao pergdao = new ModPerguntaDao();
                int ord = 1;
                for (Perguntas p2 : pergdao.perguntademanda()) {
                    modelo2.addRow(new Object[]{
                        ord++,
                        p2.getDescpergunta(),
                        p2.getResposta()
                    });
                    //System.o.println("tabela pergunta - " + ord);
                    modelo2.setNumRows(ord - 1);
                }

            } else { //se nao existir uma demanda todos os valores s�o zerados
                setor = "setor = " + SetorUsuario;
                System.out.println(" setorteste" + setor);
                preenchercb();
                EdEndereco.setText("");
                EdDocumento.setText("");
                EdProcedimento.setText("");
                EdDtdocumento.setText("");
                EdDtPericia.setText("");
                EdDtRecebidoIC.setText("");
                EdDtEntrega.setText("");
                EdProcedimento.setText("");
                EdObservacao.setText("");
                EdObjetos.setText("");
                RbAtendimento.setSelected(true);
                RbCobranca.setSelected(false);
                //EdLacre.setText("");
                RbIt.setSelected(false);
                RbLaudo.setSelected(true);
                CbTipo.setSelectedIndex(0);
                CbDelegado.setSelectedIndex(0);
                CbDelegLaudo.setSelectedIndex(0);
                CbDelegSolicitante.setSelectedIndex(0);
                CbDocumento.setSelectedIndex(0);
                CbProcedimento.setSelectedIndex(0);
                //BtLaudo.setVisible(false);
                BtObjeto.setVisible(false);
                BtVeiculo.setVisible(false);
                Btgravar.setVisible(true);
                TabLaudo.setEnabledAt(1, false);
                if (ddao.existe(Coddemanda)) {
                    Btgravar.setText("Alterar");
                } else {
                    Btgravar.setText("Gravar");
                }
            }
        }
//         else {
//           
//        }

        demandaanterior = EdDemanda.getText();
        tabelainicial();
    }

    private void jMenuItem2ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jMenuItem2ActionPerformed
        try {
            Ftipo dialog = new Ftipo(new javax.swing.JFrame(), true);
            dialog.setLocationRelativeTo(null);
            dialog.setVisible(true);
        } catch (SQLException ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        }

    }//GEN-LAST:event_jMenuItem2ActionPerformed

    private void jMenuItem4ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jMenuItem4ActionPerformed
        FtipoItem dialog = new FtipoItem(new javax.swing.JFrame(), true);
        dialog.setVisible(true);
    }//GEN-LAST:event_jMenuItem4ActionPerformed

    private void jMenuItem3ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jMenuItem3ActionPerformed
        Fdelegado dialog = new Fdelegado(new javax.swing.JFrame(), true);
        dialog.setVisible(true);

        CbDelegado.removeAllItems();
        model.DAO.DelegadoDAO delta = new model.DAO.DelegadoDAO();
        int buscar = 0;
        int achei = 0;
        for (Delegado Dt : delta.read()) {
            CbDelegado.addItem(Dt.getNomeDelegado());
            if (Dt.getNomeDelegado().equals(Fdelegado.nomedelegado)) {
                achei = buscar;
            }
            buscar++;
        }
        CbDelegado.setSelectedIndex(achei);
        CbDelegSolicitante.setSelectedIndex(delta.buscadelegacia(CbDelegado.getSelectedItem().toString()));

    }//GEN-LAST:event_jMenuItem3ActionPerformed


    private void formWindowActivated(java.awt.event.WindowEvent evt) {//GEN-FIRST:event_formWindowActivated

    }//GEN-LAST:event_formWindowActivated

    private void jMenuItem5ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jMenuItem5ActionPerformed
        Fdelegacia dialog = new Fdelegacia(new javax.swing.JFrame(), true);
        dialog.setLocationRelativeTo(null);
        dialog.setVisible(true);
    }//GEN-LAST:event_jMenuItem5ActionPerformed

    private void jMenuItem6ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jMenuItem6ActionPerformed
        // TODO add your handling code here:
        Fusuario dialog = new Fusuario(new javax.swing.JFrame(), true);
        dialog.setLocationRelativeTo(null);
        dialog.setVisible(true);
    }//GEN-LAST:event_jMenuItem6ActionPerformed

    private void formWindowClosed(java.awt.event.WindowEvent evt) {//GEN-FIRST:event_formWindowClosed

    }//GEN-LAST:event_formWindowClosed

    private void formWindowDeactivated(java.awt.event.WindowEvent evt) {//GEN-FIRST:event_formWindowDeactivated

    }//GEN-LAST:event_formWindowDeactivated

    private void formWindowClosing(java.awt.event.WindowEvent evt) {//GEN-FIRST:event_formWindowClosing
        File existe = new File("C:\\perícia\\aberto.mpg");
        existe.delete();
    }//GEN-LAST:event_formWindowClosing

    private void TabLaudoFocusLost(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_TabLaudoFocusLost
        // TODO add your handling code here:
    }//GEN-LAST:event_TabLaudoFocusLost

    private void TabLaudoFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_TabLaudoFocusGained
        // TODO add your handling code here:
    }//GEN-LAST:event_TabLaudoFocusGained

    private void jPanel3FocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_jPanel3FocusGained
        // TODO add your handling code here:
    }//GEN-LAST:event_jPanel3FocusGained

    private void btperguntaActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_btperguntaActionPerformed
        FPerguntas dialog = new FPerguntas(new javax.swing.JFrame(), true);
        dialog.setLocationRelativeTo(null);
        dialog.setTitle("Demanda :" + TelaInicial.Coddemanda);
        dialog.setVisible(true);
        DefaultTableModel modelo2 = (DefaultTableModel) tabpergunta2.getModel();
        modelo2.setNumRows(0);
        ModPerguntaDao pergdao = new ModPerguntaDao();
        int ord = 1;
        for (Perguntas p2 : pergdao.perguntademanda()) {
            modelo2.addRow(new Object[]{
                ord++,
                p2.getDescpergunta(),
                p2.getResposta()
            });
            modelo2.setNumRows(ord - 1);
            //System.o.println("pergunta 2 - " + ord);
        }
    }//GEN-LAST:event_btperguntaActionPerformed

    private void tabpergunta2KeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_tabpergunta2KeyReleased
        // TODO add your handling code here:
    }//GEN-LAST:event_tabpergunta2KeyReleased

    private void tabpergunta2KeyPressed(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_tabpergunta2KeyPressed
        // TODO add your handling code here:
    }//GEN-LAST:event_tabpergunta2KeyPressed

    private void tabpergunta2MouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_tabpergunta2MouseClicked
        // TODO add your handling code here:
    }//GEN-LAST:event_tabpergunta2MouseClicked

    private void tabpergunta2FocusLost(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_tabpergunta2FocusLost
        // TODO add your handling code here:
    }//GEN-LAST:event_tabpergunta2FocusLost

    private void tabpergunta2FocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_tabpergunta2FocusGained
        // TODO add your handling code here:
    }//GEN-LAST:event_tabpergunta2FocusGained

    private void btAlterarItemActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_btAlterarItemActionPerformed
        DemandaDAO dem = new DemandaDAO();
        RelTipoItemDAO rdao = new RelTipoItemDAO();
        DescricaoDAO descdao = new DescricaoDAO();
        RelTipoItem r = new RelTipoItem();
        Descricao desc = new Descricao();

        String procu = "";
        if (dem.read().size() != -1) {
            int i = bg1.getButtonCount();

            if (!RbLaudo.isSelected()) {
                procu = Rd1.getText().substring(Rd1.getText().indexOf("-") + 2).replaceAll(" ✔", "");
                if (EdDescricao.getText().equals("")) {
                    Rd1.setText(Rd1.getText().replaceAll(" ✔", ""));
                } else {
                    Rd1.setText(Rd1.getText().replaceAll(" ✔", "") + " ✔");
                }

            } else {

                if (Rd1.isSelected()) {
                    if (EdDescricao.getText().equals("")) {
                        Rd1.setText(Rd1.getText().replaceAll(" ✔", ""));
                    } else {
                        Rd1.setText(Rd1.getText().replaceAll(" ✔", "") + " ✔");
                    }
                    procu = Rd1.getText().substring(Rd1.getText().indexOf("-") + 2).replaceAll(" ✔", "");

                } else { // 1. Pega o modelo do botão selecionado no grupo

                    // 1. Pega o modelo do botão selecionado no grupo
                    ButtonModel selecionado1 = bg1.getSelection();

                    if (selecionado1 != null) {
                        // 2. Localiza o JRadioButton correspondente ao modelo
                        JRadioButton rd = Collections.list(bg1.getElements()).stream()
                                .filter(b -> b.getModel().equals(selecionado1))
                                .map(b -> (JRadioButton) b)
                                .findFirst().orElse(null);

                        if (rd != null) {
                            // 3. Remove o checkmark atual para limpar o texto
                            String textoBase = rd.getText().replaceAll(" ✔", "");

                            // 4. Aplica o checkmark apenas se houver descrição
                            if (EdDescricao.getText().isEmpty()) {
                                rd.setText(textoBase);
                            } else {
                                rd.setText(textoBase + " ✔");
                            }

                            // 5. Extrai o valor para a variável 'procu'
                            procu = rd.getText().substring(rd.getText().indexOf("-") + 2).replaceAll(" ✔", "");
                        }
                    }
                }
            }

            int codigo = rdao.codigoitem(procu);
            int od = rdao.vernumeracao1(EdDemanda.getText(), codigo);
            if (od == 0) {
                od = 1;
            }

            if (descdao.temitem(EdDemanda.getText(), codigo)) {
                r = rdao.leritem2(EdDemanda.getText(), codigo, tipoatual).get(0);
                desc.setDemanda(EdDemanda.getText());
                desc.setTipo(codigo);
                desc.setOrdem(od);
                desc.setOrdem2(1);
                descdao.apagar(desc);
            }

            if (RbLaudo.isSelected()) {
                desc.setDemanda(EdDemanda.getText());
                desc.setTipo(codigo);
                desc.setOrdem(od);
                desc.setOrdem2(1);
            } else {
                desc.setDemanda(Coddemanda);
                desc.setTipo(900);
            }
            descdao.apagar(desc);
            String texto = EdDescricao.getText().replaceAll("\'", "´").replace("\"", "´´").trim();

            int ord2 = 1;
            desc.setOrdem(r.getOrdem());
            while (texto.length() > 999) {
                desc.setDescricao(texto.substring(0, 999));
                desc.setOrdem2(ord2++);
                texto = texto.substring(999);
                descdao.atualizar(desc);
            }
            desc.setDescricao(texto);
            desc.setOrdem2(ord2++);
            descdao.atualizar(desc);
            funcao.aviso("Alterado com sucesso");
        }
        System.out.println("teste rd - " + rd + " - " + rd2);

        EdDescricao.requestFocus();

    }//GEN-LAST:event_btAlterarItemActionPerformed

    private void jPanel01ComponentShown(java.awt.event.ComponentEvent evt) {//GEN-FIRST:event_jPanel01ComponentShown
        // TODO add your handling code here:
    }//GEN-LAST:event_jPanel01ComponentShown

    private void tabdemandaKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_tabdemandaKeyReleased
        EdDemanda.setText(tabdemanda.getValueAt(tabdemanda.getSelectedRow(), 0).toString());
        try {

            preencher(); // TODO add your handling code here:
        } catch (SQLException ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        } catch (IOException ex) {
            System.getLogger(TelaInicial.class.getName()).log(System.Logger.Level.ERROR, (String) null, ex);
        }
    }//GEN-LAST:event_tabdemandaKeyReleased

    private void tabdemandaKeyPressed(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_tabdemandaKeyPressed
        // TODO add your handling code here:
    }//GEN-LAST:event_tabdemandaKeyPressed

    private void tabdemandaMouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_tabdemandaMouseClicked
        // TODO add your handling code here:
        Coddemanda = tabdemanda.getValueAt(tabdemanda.getSelectedRow(), 0).toString();
        EdDemanda.setText(Coddemanda);
        EdDemanda.requestFocus();
        RbAtendimento.requestFocus();
    }//GEN-LAST:event_tabdemandaMouseClicked

    private void tabdemandaFocusLost(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_tabdemandaFocusLost
        // TODO add your handling code here:
    }//GEN-LAST:event_tabdemandaFocusLost

    private void tabdemandaFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_tabdemandaFocusGained
        // TODO add your handling code here:
    }//GEN-LAST:event_tabdemandaFocusGained

    private void btlocalizarActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_btlocalizarActionPerformed
        Flocalizar dialog = new Flocalizar(new javax.swing.JFrame(), true);
        dialog.setTitle("Demanda :" + TelaInicial.Coddemanda);
        dialog.setVisible(true);
        EdDemanda.setText(Coddemanda);
        try {
            preencher();
        } catch (SQLException ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        } catch (IOException ex) {
            System.getLogger(TelaInicial.class.getName()).log(System.Logger.Level.ERROR, (String) null, ex);
        }
    }//GEN-LAST:event_btlocalizarActionPerformed

    private void btdiretorioActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_btdiretorioActionPerformed
        File diret = new File(diretorio.getAbsolutePath());
        if (!diret.exists()) {
            diret.mkdirs();
        }
        System.out.println("diretorio - " + diretorio.toString());
        try {
            Runtime.getRuntime().exec("explorer " + diretorio);
        } catch (java.io.IOException ex) {
            JOptionPane.showMessageDialog(null, ex);
        }
    }//GEN-LAST:event_btdiretorioActionPerformed

    private void BtVeiculoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_BtVeiculoActionPerformed
        try {
            DemandaDAO DDAO = new DemandaDAO();
            FVeiculos dialog = new FVeiculos(new javax.swing.JFrame(), true);
            dialog.setTitle("Demanda :" + TelaInicial.Coddemanda);
            dialog.setVisible(true);
            preencher();
        } catch (SQLException ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        } catch (IOException ex) {
            System.getLogger(TelaInicial.class.getName()).log(System.Logger.Level.ERROR, (String) null, ex);
        }
    }//GEN-LAST:event_BtVeiculoActionPerformed

    private void BtObjetoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_BtObjetoActionPerformed
        TelaObjeto dialog = new TelaObjeto(new javax.swing.JFrame(), true);
        dialog.setTitle("Demanda :" + TelaInicial.Coddemanda);
        dialog.setVisible(rootPaneCheckingEnabled);
        try {
            preencher();
        } catch (SQLException ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        } catch (IOException ex) {
            System.getLogger(TelaInicial.class.getName()).log(System.Logger.Level.ERROR, (String) null, ex);
        }
    }//GEN-LAST:event_BtObjetoActionPerformed

    private void BtLaudoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_BtLaudoActionPerformed
        int opcao = 0;
        Demanda dema = new Demanda();
        DemandaDAO demadao = new DemandaDAO();
        if ((0 >= tabpergunta2.getRowCount()) & (RbLaudo.isSelected())) {
            Object[] options = {"Sim", "Não"};
            opcao = JOptionPane.showOptionDialog(null, "Não existe questionamento.\n Deseja continuar?", "Questionamentos", JOptionPane.DEFAULT_OPTION, JOptionPane.WARNING_MESSAGE, null, options, options[0]);
        }
        if (opcao == 0) {
            try {
                Date dataAtual = new Date();
                SimpleDateFormat formatador = new SimpleDateFormat("dd/MM/yyyy");

                // Formata a data atual
                if (EdDtEntrega.getText().indexOf("/") < 0) {
                    EdDtEntrega.setText(formatador.format(dataAtual));
                }

                funcao.processarDiretorios(EdDtEntrega.getText(), EdDtPericia.getText());
                demadao.atualizar2(Coddemanda, EdDtEntrega.getText());

                if (RbIt.isSelected()) { // é informação técnica
                    imprimir.imprimir2(true);
                } else if (RbErrata.isSelected()) { // é errata
                    imprimir.imprimir2(false);
                } else {
                    imprimir.imprimirdoc();
                }
                dema.setDemanda(EdDemanda.getText());    // "Demanda, //

            } catch (Docx4JException ex) {
                Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
            } catch (FileNotFoundException ex) {
                Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
            } catch (ParseException ex) {
                Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
            } catch (SQLException ex) {
                Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
            } catch (IOException ex) {
                System.getLogger(TelaInicial.class.getName()).log(System.Logger.Level.ERROR, (String) null, ex);
            }
        }
    }//GEN-LAST:event_BtLaudoActionPerformed

    private void BtgravarActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_BtgravarActionPerformed
        if (Btgravar.getText().equals("Alterar")) {
            gravar();
        } else {
//            String ano ="";
//            if(!EdDtEntrega.getText().equals("")){
//                ano = EdDtEntrega.getText(); 
//            } else ano = EdDtPericia.getText(); 
//            
//            Calendar cal = GregorianCalendar.getInstance();
//            String anoocorrencia = EdDtPericia.getText().substring(6, 10);
//            String anofinal = ano.substring(6, 10);
//            String anoatual = "" + cal.get(Calendar.YEAR);
//            funcao f = new funcao();
            Coddemanda = EdDemanda.getText();
            DescricaoDAO descDao = new DescricaoDAO();
            Descricao desc = new Descricao();
            RelTipoItemDAO rel = new RelTipoItemDAO();
            TipoDAO tip = new TipoDAO();
            Integer od = 1;
            DemandaDAO demdao = new DemandaDAO();
            RelTipoItem TItem = new RelTipoItem();
            TipoDAO tdao = new TipoDAO();
            DelegadoDAO ddel = new DelegadoDAO();
            DelegaciaDAO degcia = new DelegaciaDAO();
            DocumentoDAO docdao = new DocumentoDAO();
            ProcedimentoDAO procdao = new ProcedimentoDAO();
            Demanda d = new Demanda();
            String texto = "Erro ao salvar. Verifique o(s) item(ns):\n";
            List<RelTipoItem> relacao = null;
            String nome = CbTipo.getSelectedItem().toString();
            String nome2 = nome.substring(nome.indexOf("(") + 1, nome.indexOf(")"));
            nome = CbTipo.getSelectedItem().toString().substring(0, nome.indexOf(" ("));
            if (rel.lertipo(tip.buscartipo(nome, nome2).getCodTipo()).size() < 0) {
                funcao.aviso("Não existem itens para este tipo de demanda");
                try {
                    Ftipo dialog = new Ftipo(new javax.swing.JFrame(), true);
                    dialog.setLocationRelativeTo(null);
                    dialog.setVisible(true);
                } catch (SQLException ex) {
                    Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
                }
            }
            int vrl = 0;

            if (CbTipo.getSelectedIndex() < 0) {
                texto = texto + "Tipo de demanda  \n";
                vrl = 2;
            }

            if (CbDelegado.getSelectedIndex() < 0) {
                texto = texto + "Nome do delegado  \n";
                vrl = 2;
            }

            if (CbDelegSolicitante.getSelectedIndex() < 0) {
                texto = texto + "Delegacia solicitante  \n";
                vrl = 2;
            }

            if (CbDelegLaudo.getSelectedIndex() < 0) {
                texto = texto + "Delegacia p/ encaminhar o laudo  \n";
                vrl = 2;
            }

            if (CbDocumento.getSelectedIndex() < 0) {
                texto = texto + "Tipo do documento  \n";
                vrl = 2;
            }

            if (CbProcedimento.getSelectedIndex() < 0) {
                texto = texto + "Tipo de procedimento \n";
                vrl = 2;
            }
            if (EdDtdocumento.getText().equals("  /  /    ")) {
                texto = texto + "Data do documento \n";
                vrl = 2;
            }
            if (EdDtPericia.getText().equals("  /  /    ")) {
                texto = texto + "Data da perícia \n";
                vrl = 2;
            }
            if (vrl > 0) {
                JOptionPane.showMessageDialog(null, texto);
            } else {
                try {
                    d.setDemanda(EdDemanda.getText());    // "Demanda, //
                    d.setTipo(tdao.buscartipo(nome, nome2).getCodTipo());  // "tipo, "   //
                    d.setDelegado(ddel.buscarnome(CbDelegado.getSelectedItem().toString()));   // "Delegado, "     //
                    d.setDelegRequisitante(degcia.buscarnome(CbDelegSolicitante.getSelectedItem().toString()));
                    d.setDelegLaudo(degcia.buscarnome(CbDelegLaudo.getSelectedItem().toString()));
                    d.setEndereco(EdEndereco.getText());//    + "Endereco, "    //
                    d.setTipodoc(docdao.buscarnome(CbDocumento.getSelectedItem().toString()));
                    d.setDocumento(EdDocumento.getText());    //    + "Documento, "    //
                    d.setTipoproc(procdao.buscarnome(CbProcedimento.getSelectedItem().toString()));
                    d.setProcedimento(EdProcedimento.getText());       //    + "Procedimento, " //
                    d.setDtdocumento(EdDtdocumento.getText());    //    + "Dtdocumento, "//
                    d.setHrAtendimento(null); //    + "Hrdocumento, "//
                    d.setDtatendimento(EdDtPericia.getText()); //    + "DtAtendimento, "//
                    d.setDtEntrega(""); //    + "DtFinaldizacao, "//
                    d.setDtrecebimento(EdDtRecebidoIC.getText());//
                    d.setMatricula(CodUsuario);  //    //
                    d.setObservacao(EdObservacao.getText());
                    d.setEmatendimento(RbAtendimento.isSelected());
                    d.setCobranca(RbCobranca.isSelected());
                    d.setConcluido(RbIt.isSelected());
                    funcao.processarDiretorios(EdDtEntrega.getText(), EdDtPericia.getText());
                    demdao.create(d);

                    if (alteroutipo == CbTipo.getSelectedItem().toString()) {
                        descDao.apagar(d);
                    }
                    if (!RbLaudo.isSelected()) {
                        desc.setDemanda(EdDemanda.getText());
                        desc.setTipo(900);
                        desc.setOrdem(1);
                        descDao.gravar(desc);
                        TItem.setCoddemanda(EdDemanda.getText());
                        TItem.setCodTipo(TelaInicial.getCtipo());
                        TItem.setCoditem(900);
                        TItem.setNumitem(900);
                        TItem.setNumerador("1.");
                        TItem.setEditavel(true);
                        TItem.setOrdem(1);
                        descDao.incluiritem(TItem);
                    } else {
                        if (rel.lertipo(tip.buscartipo(nome, nome2).getCodTipo()).size() < 1) {
                            funcao.aviso("Não existem itens para este tipo de demanda");
                            try {
                                Ftipo dialog = new Ftipo(new javax.swing.JFrame(), true);
                                dialog.setLocationRelativeTo(null);
                                dialog.setVisible(true);
                            } catch (SQLException ex) {
                                Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
                            }
                        }

                        for (RelTipoItem t : rel.lertipo(tip.buscartipo(nome, nome2).getCodTipo())) {
                            TItem.setCoddemanda(EdDemanda.getText());
                            TItem.setCodTipo(t.getCodTipo());
                            TItem.setCoditem(t.getCoditem());
                            TItem.setNumitem(t.getNumitem());
                            TItem.setNumerador(t.getNumerador());
                            TItem.setEditavel(t.isEditavel());
                            TItem.setOrdem(od);
                            descDao.incluiritem(TItem);
                            od++;

                            if ((t.getNumitem() > 499) && (t.getNumitem() < 550)) {
                                BtVeiculo.setVisible(true);
                            }
                            if ((t.getNumitem() > 249) && (t.getNumitem() < 300)) {
                                BtVeiculo.setVisible(true);
                                DefaultTableModel modelov = (DefaultTableModel) tbveiculo.getModel();
                                modelov.setNumRows(0);
                                VeiculosDAO dao = new VeiculosDAO();
                                pont = 1;
                                String plc = "";
                                if (dao.listar(Coddemanda) != null) {
                                    for (Veiculos v : dao.listar(Coddemanda)) {
                                        if (!plc.equals(v.getPlaca().intern())) {
                                            plc = v.getPlaca();
                                            modelov.addRow(new Object[]{
                                                "V" + pont++,
                                                v.getTipo() + " " + v.getDescricao() + ", placa " + v.getPlaca()
                                            });
                                        }
                                    }
                                }
                            }
                        }
                    }
                    diretorio.mkdirs();//
                    Process process;
                    try {
                        process = Runtime.getRuntime().exec("attrib +H " + diretorio.getAbsolutePath());
                        process.waitFor();
                    } catch (IOException ex) {
                        Logger.getLogger(imprimir.class.getName()).log(Level.SEVERE, null, ex);
                    } catch (InterruptedException ex) {
                        Logger.getLogger(imprimir.class.getName()).log(Level.SEVERE, null, ex);
                    }

                    BtLaudo.setVisible(true);
                } catch (Exception ex) {
                    JOptionPane.showMessageDialog(null, ex);
                    Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
                }
                try {
                    preencher();
                } catch (SQLException ex) {
                    Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
                } catch (IOException ex) {
                    System.getLogger(TelaInicial.class.getName()).log(System.Logger.Level.ERROR, (String) null, ex);
                }
            }
        }

    }//GEN-LAST:event_BtgravarActionPerformed

    private void EdDtRecebidoICKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdDtRecebidoICKeyReleased
        if (evt.getKeyCode() == 38) {
            EdDtRecebidoIC.setText(aumentardata(EdDtRecebidoIC.getText()));
        }
        if (evt.getKeyCode() == 40) {
            EdDtRecebidoIC.setText(diminuirdata(EdDtRecebidoIC.getText()));
        }                     // TODO add your handling code here:
    }//GEN-LAST:event_EdDtRecebidoICKeyReleased

    private void EdDtdocumentoKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdDtdocumentoKeyReleased
        if (evt.getKeyCode() == 38) {
            EdDtdocumento.setText(aumentardata(EdDtdocumento.getText()));
        }
        if (evt.getKeyCode() == 40) {
            EdDtdocumento.setText(diminuirdata(EdDtdocumento.getText()));
        }
    }//GEN-LAST:event_EdDtdocumentoKeyReleased

    private void EdDtdocumentoMouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_EdDtdocumentoMouseClicked
        // TODO add your handling code here:
    }//GEN-LAST:event_EdDtdocumentoMouseClicked

    private void CbDelegLaudoKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_CbDelegLaudoKeyReleased
        String letra = (evt.getKeyChar() + "").toUpperCase();
        if (letra.matches("[A-Z]*") | letra.matches("[0-9]*") | evt.getKeyCode() == KeyEvent.VK_BACK_SPACE) {
            if (evt.getKeyCode() == 8 & cbtexto.length() > 0) {
                cbtexto = cbtexto.substring(0, cbtexto.length() - 1);
            } else {
                cbtexto = cbtexto + evt.getKeyChar();
            }
            CbDelegLaudo.removeAllItems();
            DelegaciaDAO deldao = new DelegaciaDAO();
            //CbDelegSolicitante.addItem("");
            for (Delegacia Dt : deldao.read2(cbtexto)) {
                CbDelegLaudo.addItem(Dt.getNomedelegacia());
            }
        }
    }//GEN-LAST:event_CbDelegLaudoKeyReleased

    private void CbDelegLaudoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_CbDelegLaudoActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegLaudoActionPerformed

    private void CbDelegLaudoMouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_CbDelegLaudoMouseClicked
        cbtexto = "";
    }//GEN-LAST:event_CbDelegLaudoMouseClicked

    private void CbDelegLaudoPopupMenuWillBecomeVisible(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbDelegLaudoPopupMenuWillBecomeVisible
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegLaudoPopupMenuWillBecomeVisible

    private void CbDelegLaudoPopupMenuWillBecomeInvisible(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbDelegLaudoPopupMenuWillBecomeInvisible
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegLaudoPopupMenuWillBecomeInvisible

    private void CbDelegLaudoFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_CbDelegLaudoFocusGained
        if (CbDelegLaudo.getSelectedIndex() == 0) {
            CbDelegLaudo.setSelectedIndex(CbDelegSolicitante.getSelectedIndex());
        }        // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegLaudoFocusGained

    private void CbDelegSolicitanteKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_CbDelegSolicitanteKeyReleased
        String letra = (evt.getKeyChar() + "").toUpperCase();
        if (letra.matches("[A-Z]*") | letra.matches("[0-9]*") | evt.getKeyCode() == KeyEvent.VK_BACK_SPACE) {
            if (evt.getKeyCode() == 8 & cbtexto.length() > 0) {
                cbtexto = cbtexto.substring(0, cbtexto.length() - 1);
            } else {
                cbtexto = cbtexto + evt.getKeyChar();
            }
            CbDelegSolicitante.removeAllItems();
            DelegaciaDAO deldao = new DelegaciaDAO();
            //System.o.println("texto - "+ cbtexto);
            //CbDelegSolicitante.addItem("");
            for (Delegacia Dt : deldao.read2(cbtexto)) {
                CbDelegSolicitante.addItem(Dt.getNomedelegacia());
            }        // TODO add your handling code here:
        }
    }//GEN-LAST:event_CbDelegSolicitanteKeyReleased

    private void CbDelegSolicitanteActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_CbDelegSolicitanteActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegSolicitanteActionPerformed

    private void CbDelegSolicitanteMouseReleased(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_CbDelegSolicitanteMouseReleased
        cbtexto = "";
    }//GEN-LAST:event_CbDelegSolicitanteMouseReleased

    private void CbDelegSolicitanteMouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_CbDelegSolicitanteMouseClicked
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegSolicitanteMouseClicked

    private void CbDelegSolicitantePopupMenuWillBecomeVisible(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbDelegSolicitantePopupMenuWillBecomeVisible
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegSolicitantePopupMenuWillBecomeVisible

    private void CbDelegSolicitantePopupMenuWillBecomeInvisible(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbDelegSolicitantePopupMenuWillBecomeInvisible
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegSolicitantePopupMenuWillBecomeInvisible

    private void EdProcedimentoFocusLost(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_EdProcedimentoFocusLost
        // TODO add your handling code here:
    }//GEN-LAST:event_EdProcedimentoFocusLost

    private void CbDocumentoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_CbDocumentoActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDocumentoActionPerformed

    private void CbDocumentoPopupMenuWillBecomeVisible(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbDocumentoPopupMenuWillBecomeVisible
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDocumentoPopupMenuWillBecomeVisible

    private void CbDocumentoPopupMenuWillBecomeInvisible(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbDocumentoPopupMenuWillBecomeInvisible
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDocumentoPopupMenuWillBecomeInvisible

    private void CbDocumentoFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_CbDocumentoFocusGained
        // TODO add your handling code here:
    }//GEN-LAST:event_CbDocumentoFocusGained

    private void EdDocumentoFocusLost(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_EdDocumentoFocusLost
        // TODO add your handling code here:
    }//GEN-LAST:event_EdDocumentoFocusLost

    private void CbProcedimentoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_CbProcedimentoActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_CbProcedimentoActionPerformed

    private void CbTipoKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_CbTipoKeyReleased
        String letra = (evt.getKeyChar() + "").toUpperCase();
        if (letra.matches("[A-Z]*") | letra.matches("[0-9]*") | evt.getKeyCode() == KeyEvent.VK_BACK_SPACE) {
            if (evt.getKeyCode() == 8 & cbtexto.length() > 0) {
                cbtexto = cbtexto.substring(0, cbtexto.length() - 1);
            } else {
                cbtexto = cbtexto + evt.getKeyChar();
            }
            CbTipo.removeAllItems();
            TipoDAO tipdao = new TipoDAO();
            //CbTipo.addItem("escolha um item");
            for (Tipo Dt : tipdao.read2(cbtexto, setor)) {
                CbTipo.addItem(Dt.getDescricao() + " (" + Dt.getHistorico() + ")");
            }
        }
    }//GEN-LAST:event_CbTipoKeyReleased

    private void CbTipoKeyPressed(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_CbTipoKeyPressed

    }//GEN-LAST:event_CbTipoKeyPressed

    private void CbTipoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_CbTipoActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_CbTipoActionPerformed

    private void CbTipoMouseReleased(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_CbTipoMouseReleased
        cbtexto = "";
    }//GEN-LAST:event_CbTipoMouseReleased

    private void CbTipoMousePressed(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_CbTipoMousePressed
        // TODO add your handling code here:
    }//GEN-LAST:event_CbTipoMousePressed

    private void CbTipoMouseExited(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_CbTipoMouseExited
        // TODO add your handling code here:
    }//GEN-LAST:event_CbTipoMouseExited

    private void CbTipoMouseEntered(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_CbTipoMouseEntered
        // TODO add your handling code here:
    }//GEN-LAST:event_CbTipoMouseEntered

    private void CbTipoMouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_CbTipoMouseClicked
        cbtexto = "";

    }//GEN-LAST:event_CbTipoMouseClicked

    private void CbTipoPopupMenuWillBecomeVisible(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbTipoPopupMenuWillBecomeVisible
        // TODO add your handling code here:
    }//GEN-LAST:event_CbTipoPopupMenuWillBecomeVisible

    private void CbTipoPopupMenuWillBecomeInvisible(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbTipoPopupMenuWillBecomeInvisible
        // TODO add your handling code here:
    }//GEN-LAST:event_CbTipoPopupMenuWillBecomeInvisible

    private void CbTipoPopupMenuCanceled(javax.swing.event.PopupMenuEvent evt) {//GEN-FIRST:event_CbTipoPopupMenuCanceled
        // TODO add your handling code here:
    }//GEN-LAST:event_CbTipoPopupMenuCanceled

    private void CbTipoFocusLost(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_CbTipoFocusLost
//        if (alteroutipo == CbTipo.getSelectedItem().toString()) {            
//            alteroutipo = "";
//        } else{
//            
//        }
    }//GEN-LAST:event_CbTipoFocusLost

    private void CbTipoFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_CbTipoFocusGained
        alteroutipo = CbTipo.getSelectedItem().toString();
    }//GEN-LAST:event_CbTipoFocusGained

    private void EdDemandaKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdDemandaKeyReleased
        if (!EdDtPericia.getText().equals("")) {
            //BtLaudo.setVisible(false);
            EdEndereco.setText("");
            EdDocumento.setText("");
            EdProcedimento.setText("");
            EdDtdocumento.setText("");
            EdDtPericia.setText("");
            EdDtRecebidoIC.setText("");
            EdDtEntrega.setText("");
            EdProcedimento.setText("");
            EdObservacao.setText("");
            EdObjetos.setText("");
            RbAtendimento.setSelected(true);
            RbCobranca.setSelected(false);
            //EdLacre.setText("");
            RbIt.setSelected(false);
            CbTipo.setSelectedIndex(0);
            CbDelegado.setSelectedIndex(0);
            CbDelegLaudo.setSelectedIndex(0);
            CbDelegSolicitante.setSelectedIndex(0);
            CbDocumento.setSelectedIndex(0);
            CbProcedimento.setSelectedIndex(0);
        }
// TODO add your handling code here:
        lertabela(EdDemanda.getText());
    }//GEN-LAST:event_EdDemandaKeyReleased

    private void EdDemandaKeyPressed(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdDemandaKeyPressed
        // TODO add your handling code here:
    }//GEN-LAST:event_EdDemandaKeyPressed

    private void EdDemandaFocusLost(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_EdDemandaFocusLost
        EdDemanda.setText(EdDemanda.getText().replace(" ", ""));
        for (int i = EdDemanda.getText().length(); i < 11; i++) {
            EdDemanda.setText("0" + EdDemanda.getText());
        }
        TelaInicial.setCoddemanda(EdDemanda.getText());
        if (EdDemanda.getText().equals("00000000000")) {
            EdDemanda.setText("");
        }
        Btgravar.setVisible(true);
        try {
            preencher();
        } catch (SQLException ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        } catch (IOException ex) {
            System.getLogger(TelaInicial.class.getName()).log(System.Logger.Level.ERROR, (String) null, ex);
        }

    }//GEN-LAST:event_EdDemandaFocusLost

    private void jMenuItem7ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jMenuItem7ActionPerformed
        try {

            JFileChooser fileChooser = new JFileChooser();
            // Mostra o di�logo de sele��o de arquivo.        
            fileChooser.setCurrentDirectory(diretorio);
            fileChooser.setFileFilter(new FileNameExtensionFilter("Arquivos dbk", "dbk"));
            //JOptionPane.showMessageDialog(null,fileChooser.f
            int retorno = fileChooser.showOpenDialog(null);

            if (retorno == JFileChooser.APPROVE_OPTION) {
                funcao.inserirdemada(fileChooser.getSelectedFile().getPath());
            }
        } catch (Exception e) {
            JOptionPane.showMessageDialog(null, e);
        }


    }//GEN-LAST:event_jMenuItem7ActionPerformed

    private void jMenuItem8ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jMenuItem8ActionPerformed
        JFileChooser fileChooser = new JFileChooser();
        fileChooser.setCurrentDirectory(new File("c:\\perícia\\bd\\dbk\\"));
        fileChooser.setFileFilter(new FileNameExtensionFilter("Arquivos dbk", "dbk"));
        int retorno = fileChooser.showOpenDialog(null);

        if (retorno == JFileChooser.APPROVE_OPTION) {
            funcao.inserirdemada(fileChooser.getSelectedFile().getPath());
        }
    }//GEN-LAST:event_jMenuItem8ActionPerformed

    private void EdDtdocumentoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_EdDtdocumentoActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_EdDtdocumentoActionPerformed

    private void EdDemandaActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_EdDemandaActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_EdDemandaActionPerformed

    private void jMenuItem9ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jMenuItem9ActionPerformed
        try {
            FInserirItem2 dialog = new FInserirItem2(new javax.swing.JFrame(), true);
            dialog.setVisible(true);
            preencher();
            // TODO add your handling code here:
        } catch (SQLException ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        } catch (IOException ex) {
            System.getLogger(TelaInicial.class.getName()).log(System.Logger.Level.ERROR, (String) null, ex);
        }
    }//GEN-LAST:event_jMenuItem9ActionPerformed
    public static Boolean EUnidade(String unid) {
        boolean esim = true;

        String possiveis = ",R$,m,km,cm,mm,l,kg,g,kgf,grf,";
        if (possiveis.indexOf("," + unid + ",") > -1) {
            esim = true;
        } else {
            esim = false;
        }
//        if (unid.equals("")) {
//            esim = true;
//        }

        return esim;
    }
    private void EdDescricaoKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdDescricaoKeyReleased
        setTextoitem(EdDescricao.getText());
        int posinicial = EdDescricao.getText().length();
        boolean teclou = false;

        if (evt.getKeyCode() == KeyEvent.VK_F2) {
            FModItem dialog = new FModItem(new javax.swing.JFrame(), true);
            dialog.setTitle(textoradio);
            dialog.setVisible(true);
            EdDescricao.setText(TelaInicial.getTextoitem());
            teclou = true;
        }
        int s = 0;
        String veic = "", numero = "0123456789.,", letra = "", unid = "", num = "";
        int posicao = EdDescricao.getCaretPosition(), espaco = 0;
        //int posinicio = posicao;
        String letra2 = "\n", letra1 = "";

        Boolean sair = false;

        if (evt.getKeyCode() == KeyEvent.VK_F3) {
            teclou = true;
            int pos = posicao;

            while (!sair) {
                if (EdDescricao.getText().substring(pos - 1, pos).equals(letra2)) {
                    break;
                }
                if (EdDescricao.getText().substring(pos - 1, pos).equals(" ")) {
                    espaco++;
                }
                if (espaco > 1) {
                    break;
                }
                if ((EUnidade(unid)) && (!EdDescricao.getText().substring(pos - 1, pos).equals(numero)) && (espaco > 0)) {
                    break;
                }
                if (!sair) {
                    if (numero.indexOf(EdDescricao.getText().substring(pos - 1, pos)) > -1) {
                        num = EdDescricao.getText().substring(pos - 1, pos) + num;
                    } else if (espaco < 2) {
                        unid = EdDescricao.getText().substring(pos - 1, pos) + unid;
                        unid = unid.replaceAll(" ", "");
                    }
                }
                pos--;
            }
            unid = unid.substring(unid.indexOf(" ") + 1);
            posinicial = pos;

            float teste = 0;
            num = num.replaceAll(",", ".").replaceAll(" ", "");
            try {
                teste = Float.valueOf(num).floatValue();
            } catch (Exception e) {
                teste = 0;
            }
            String res = "";
            unid = unid.replaceAll(" ", "");

            if (teste != 0) {
                if (EUnidade(unid) && !unid.toUpperCase().equals("V")) { //  É texto
                    res = funcao.valorPorExtenso(teste, unid);
                    if (posicao < EdDescricao.getText().length()) {
                        EdDescricao.setText(EdDescricao.getText().substring(0, posicao) + res + EdDescricao.getText().substring(posicao + 1));
                    } else {
                        EdDescricao.setText(EdDescricao.getText().substring(0, posicao) + res);
                    }
                } else {

                    if (!EUnidade(unid) && !unid.toUpperCase().equals("V")) { //Não é medida
                        if (posicao < EdDescricao.getText().length()) {
                            EdDescricao.setText(EdDescricao.getText().substring(0, posicao) + " " + funcao.valorPorExtenso(teste, unid) + EdDescricao.getText().substring(posicao + 1));
                        } else {
                            EdDescricao.setText(EdDescricao.getText().substring(0, posicao) + " " + funcao.valorPorExtenso(teste, ""));
                        }
                    }
                }
                pos = posicao;
                while (!EdDescricao.getText().substring(pos - 1, pos).equals(" ") && pos > 1) {
                    letra = EdDescricao.getText().substring(pos - 1, pos);
                    pos--;
                    if (numero.indexOf(letra) > -1) {
                        veic = letra + veic;
                    }
                }
                if (letra.toUpperCase().equals("V")) {
                    pveic = letra + veic;
                    String subst = pveic;
                    for (int v = 0; v < pont - 1; v++) {
                        if (tbveiculo.getValueAt(v, 0).toString().equals(pveic.toUpperCase())) {
                            subst = tbveiculo.getValueAt(v, 1).toString();
                            EdDescricao.setText(EdDescricao.getText().substring(0, pos + pveic.length()) + " (" + subst + ")" + EdDescricao.getText().substring(pos + pveic.length()));
                        }
                    }
                }
            }
        }
        if (teclou) {
            EdDescricao.setCaretPosition(posicao + EdDescricao.getText().length() - posinicial);
        }

    }//GEN-LAST:event_EdDescricaoKeyReleased
    // TODO add your handling code here:

//

    private void EdDtRecebidoICFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_EdDtRecebidoICFocusGained
        if (EdDtRecebidoIC.getText().indexOf("/ ") > 1) {
            if (EdDtdocumento.getText().indexOf("/ ") < 1) {
                String dt = EdDtdocumento.getText();
                EdDtRecebidoIC.setText(dt.substring(0, 2) + "/" + dt.substring(2, 4) + "/" + dt.substring(4, 8));
                EdDtRecebidoIC.setText(dt);
            }
        }
    }//GEN-LAST:event_EdDtRecebidoICFocusGained

    private void panel1MouseReleased(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_panel1MouseReleased
        int teste = bg1.getSelection().getMnemonic();
        int teste2 = bg1.getSelection().hashCode();
        System.out.println("botao - " + teste + " / " + teste2);
    }//GEN-LAST:event_panel1MouseReleased

    private void btdiretorio1ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_btdiretorio1ActionPerformed
        try {
            Runtime.getRuntime().exec("explorer " + diretorio);
        } catch (java.io.IOException ex) {
            JOptionPane.showMessageDialog(null, ex);
        }
    }//GEN-LAST:event_btdiretorio1ActionPerformed

    private void ch10ItemStateChanged(java.awt.event.ItemEvent evt) {//GEN-FIRST:event_ch10ItemStateChanged
        tabelainicial();        // TODO add your handling code here:
    }//GEN-LAST:event_ch10ItemStateChanged

    private void EdEnderecoKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdEnderecoKeyReleased
        if (evt.getKeyCode() == KeyEvent.VK_F3) {
            EdEndereco.setText(funcao.Nome(EdEndereco.getText()));
        }
    }//GEN-LAST:event_EdEnderecoKeyReleased

    private void RbErrataMouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_RbErrataMouseClicked

    }//GEN-LAST:event_RbErrataMouseClicked

    private void RbErrataMouseReleased(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_RbErrataMouseReleased
        if (RbErrata.isSelected()) {
            Btgravar.setSelected(false);
        } else {
            Btgravar.setSelected(true);
        }        // TODO add your handling code here:
    }//GEN-LAST:event_RbErrataMouseReleased

    private void EdDtPericiaFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_EdDtPericiaFocusGained
        if (EdDtPericia.getText().indexOf("/ ") > 1) {
            if (EdDtRecebidoIC.getText().indexOf("/ ") < 1) {
                String dt = EdDtRecebidoIC.getText();
                EdDtPericia.setText(dt.substring(0, 2) + "/" + dt.substring(2, 4) + "/" + dt.substring(4, 8));
                EdDtPericia.setText(dt);
            }
        }
    }//GEN-LAST:event_EdDtPericiaFocusGained

    private void panel1MouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_panel1MouseClicked
        // TODO add your handling code here:
    }//GEN-LAST:event_panel1MouseClicked

    private void EdDemandaFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_EdDemandaFocusGained
        demandaanterior = EdDemanda.getText();     // TODO add your handling code here:
    }//GEN-LAST:event_EdDemandaFocusGained

    private void RbAtendimentoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_RbAtendimentoActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_RbAtendimentoActionPerformed

    private void EdObservacaoKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdObservacaoKeyReleased
        if (evt.getKeyCode() == KeyEvent.VK_F3) {
            EdObservacao.setText(funcao.Nome(EdObservacao.getText()));
        }
    }//GEN-LAST:event_EdObservacaoKeyReleased

    private void jButton1ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_jButton1ActionPerformed
        String urlParaAbrir = "https://www.dptc.pc.pi.gov.br/amplo-v2/view/pericia/demanda/formularioDemanda.jsf?id=" + EdDemanda.getText().substring(0, 8);

        // Verifica se a API Desktop é suportada no ambiente
        if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
            try {
                // Cria o URI
                URI url = new URI(urlParaAbrir);

                // Abre o URI no navegador padrão
                Runtime.getRuntime().exec("cmd /c start chrome " + url);
                System.out.println("Link aberto: " + urlParaAbrir);

            } catch (URISyntaxException e) {
                System.err.println("Erro de sintaxe do URI: " + e.getMessage());
            } catch (IOException e) {
                System.err.println("Erro ao tentar abrir o navegador: " + e.getMessage());
            }
        } else {
            System.out.println("Ação de navegação (BROWSE) não é suportada neste ambiente.");
        }
    }//GEN-LAST:event_jButton1ActionPerformed

    private void RbCobrancaActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_RbCobrancaActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_RbCobrancaActionPerformed

    private void rdGenericoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_rdGenericoActionPerformed
        // 1. Identifica qual rádio foi clicado
        JRadioButton rdClicado = (JRadioButton) evt.getSource();

        RelTipoItemDAO tdao = new RelTipoItemDAO();
        Descricao desc = new Descricao();
        EdDescricao.setText("");
        String texto = "";

        // 2. Extrai o texto do rádio clicado (limpando o "-" e o checkmark)
        String radioTexto = rdClicado.getText();
        String procu = radioTexto.substring(radioTexto.indexOf("-") + 2).replaceAll(" ✔", "");

        // 3. Lógica de busca no banco
        for (RelTipoItem r2 : tdao.leritem(EdDemanda.getText())) {
            if (r2.getDescitem().equals(procu)) {
                texto = texto + r2.getDescricao();
                desc.setOrdem(r2.getOrdem());
            }
        }

        // 4. Atualiza os campos da tela
        setCitem(tdao.buscaritem(procu));
        EdDescricao.setText(texto);
        textoradio = radioTexto;

        // 5. Para o "rd = X", podemos usar o ActionCommand que definimos na criação
        // ou simplesmente extrair o número do nome do componente se necessário
        try {
            rd = Integer.parseInt(rdClicado.getActionCommand());
        } catch (NumberFormatException e) {
            // Fallback caso não tenha definido ActionCommand
        }
    }//GEN-LAST:event_rdGenericoActionPerformed

    private void EdDtEntregaActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_EdDtEntregaActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_EdDtEntregaActionPerformed

    private void CbDelegSolicitanteFocusGained(java.awt.event.FocusEvent evt) {//GEN-FIRST:event_CbDelegSolicitanteFocusGained
    if (CbDelegSolicitante.getSelectedIndex() == 0) {
            if (!CbDelegado.getSelectedItem().toString().equals("")) {
                DelegadoDAO deldao = new DelegadoDAO();
                Demanda dem = new Demanda();
                CbDelegSolicitante.setSelectedIndex(deldao.buscadelegacia(CbDelegado.getSelectedItem().toString()));
            }
        }           // TODO add your handling code here:
    }//GEN-LAST:event_CbDelegSolicitanteFocusGained

    private void EdDtPericiaKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdDtPericiaKeyReleased
        if (evt.getKeyCode() == 38) {
            EdDtPericia.setText(aumentardata(EdDtPericia.getText()));
        }
        if (evt.getKeyCode() == 40) {
            EdDtPericia.setText(diminuirdata(EdDtPericia.getText()));
        }
        setTextoitem(textoitem);        // TODO add your handling code here:
    }//GEN-LAST:event_EdDtPericiaKeyReleased

    public String aumentardata(String dataatual) {
        String dia = dataatual.substring(0, 2);
        String mes = dataatual.substring(3, 5);
        String ano = dataatual.substring(6, 10);
        int idia = Integer.parseInt(dia);
        int imes = Integer.parseInt(mes);
        int iano = Integer.parseInt(ano);
        if (imes == 2) {
            if (iano % 4 == 0) {
                if (idia == 28) {
                    idia = idia + 1;
                } else if (idia == 29) {
                    idia = 1;
                    imes = 3;
                } else {
                    idia = idia + 1;
                }

            } else {
                if (idia == 28) {
                    idia = 1;
                    imes = 3;
                } else {
                    idia = idia + 1;
                }
            }

        } else if (imes == 1 | imes == 3 | imes == 5 | imes == 7 | imes == 8 | imes == 10) {
            if (idia == 31) {
                imes = ++imes;
                idia = 1;
            } else {
                idia = idia + 1;
            }
        } else if (imes == 4 | imes == 6 | imes == 9 | imes == 11) {
            if (idia == 30) {
                imes = ++imes;
                idia = 1;
            } else {
                idia = idia + 1;
            }
        } else if (imes == 12) {
            if (idia == 31) {
                imes = 1;
                idia = 1;
                iano = iano + 1;
            } else {
                idia = idia + 1;
            }
        }

        dia = "" + idia;
        if (dia.length() < 2) {
            dia = "0" + idia;
        }
        mes = "" + imes;
        if (mes.length() < 2) {
            mes = "0" + imes;
        }
        ano = iano + "";
        return (dia + "/" + mes + "/" + ano);
    }

    public String diminuirdata(String dataatual) {
        String dia = dataatual.substring(0, 2);
        String mes = dataatual.substring(3, 5);
        String ano = dataatual.substring(6, 10);
        int idia = Integer.parseInt(dia);
        int imes = Integer.parseInt(mes);
        int iano = Integer.parseInt(ano);
        if (imes == 3) {
            if (idia == 1) {
                imes = 2;
                idia = 28;
                if (iano % 4 == 0) {
                    idia = 29;
                }
            } else {
                idia = idia - 1;
            }
        } else if (imes == 2 | imes == 4 | imes == 6 | imes == 7 | imes == 9 | imes == 11) {
            if (idia == 1) {
                imes = --imes;
                idia = 31;
            } else {
                idia = idia - 1;
            }
        } else if (imes == 5 | imes == 7 | imes == 8| imes == 10 | imes == 12) {
            if (idia == 1) {
                imes = --imes;
                idia = 30;
            } else {
                idia = idia - 1;
            }
        } else if (imes == 4 | imes == 6 | imes == 9 | imes == 11) {
            if (idia == 30) {
                imes = ++imes;
                idia = 1;
            } else {
                idia = idia + 1;
            }
        } else if (imes == 1) {
            if (idia == 1) {
                imes = 12;
                idia = 31;
                iano = iano - 1;
            } else {
                idia = idia - 1;
            }
        }

        dia = "" + idia;
        if (dia.length() < 2) {
            dia = "0" + idia;
        }
        mes = "" + imes;
        if (mes.length() < 2) {
            mes = "0" + imes;
        }
        ano = iano + "";
        return (dia + "/" + mes + "/" + ano);
    }

    public static void main(String args[]) {
        /* Set the Nimbus look and feel */
//<editor-fold defaultstate="collapsed" desc=" Look and feel setting code (optional) ">
        /* If Nimbus (introduced in Java SE 6) is not available, stay with the default look and feel.
      * For details see http://download.oracle.com/javase/tutorial/uiswing/lookandfeel/plaf.html 
         */
        try {
            for (javax.swing.UIManager.LookAndFeelInfo info : javax.swing.UIManager.getInstalledLookAndFeels()) {
                if ("Nimbus".equals(info.getName())) {
                    javax.swing.UIManager.setLookAndFeel(info.getClassName());
                    break;
                }
            }
        } catch (ClassNotFoundException ex) {
            JOptionPane.showMessageDialog(null, ex);
            java.util.logging.Logger.getLogger(TelaObjeto.class.getName()).log(java.util.logging.Level.SEVERE, null, ex);
        } catch (InstantiationException ex) {
            JOptionPane.showMessageDialog(null, ex);
            java.util.logging.Logger.getLogger(TelaObjeto.class.getName()).log(java.util.logging.Level.SEVERE, null, ex);
        } catch (IllegalAccessException ex) {
            JOptionPane.showMessageDialog(null, ex);
            java.util.logging.Logger.getLogger(TelaObjeto.class.getName()).log(java.util.logging.Level.SEVERE, null, ex);
        } catch (javax.swing.UnsupportedLookAndFeelException ex) {
            JOptionPane.showMessageDialog(null, ex);
            java.util.logging.Logger.getLogger(TelaObjeto.class.getName()).log(java.util.logging.Level.SEVERE, null, ex);
        }
//</editor-fold>
//</editor-fold>

        /* Create and display the form */
        java.awt.EventQueue.invokeLater(new Runnable() {
            public void run() {
                try {
                    new TelaInicial().setVisible(true);
                } catch (CloneNotSupportedException ex) {
                    JOptionPane.showMessageDialog(null, ex);
                    Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
                }
            }
        });
    }

    public MaskFormatter Mascara(String Mascara) {
        MaskFormatter F_Mascara = new MaskFormatter();
        try {
            F_Mascara.setMask(Mascara); //Atribui a mascara
            F_Mascara.setPlaceholderCharacter(' '); //Caracter para preencimento 
        } catch (Exception excecao) {
            excecao.printStackTrace();
        }
        return F_Mascara;
    }

    public void buscartabela(int indice) {
        if (indice > -1) {
            Demanda dem = new Demanda();
            DemandaDAO dao = new DemandaDAO();
//                funcao f = new funcao();
            String teste = "" + tabdemanda.getValueAt(indice, 0);
            dem = dao.readForDesc("" + tabdemanda.getValueAt(indice, 0));

            TelaInicial.setCoddemanda("" + tabdemanda.getValueAt(indice, 0));
            EdDemanda.setText(dem.getDemanda());

            form.setTitle(dem.getDemanda());
            TipoDAO tipdao = new TipoDAO();
            DelegaciaDAO deldao = new DelegaciaDAO();
            DelegadoDAO delta = new DelegadoDAO();
            DocumentoDAO docdao = new DocumentoDAO();
            ProcedimentoDAO proc = new ProcedimentoDAO();
            ObjetoDAO odao = new ObjetoDAO();
            VeiculosDAO vdao = new VeiculosDAO();

            EdEndereco.setText(dem.getEndereco());
            EdDocumento.setText(dem.getDocumento());
            int test = tipdao.buscar(dem.getTipo());
            CbTipo.setSelectedIndex(tipdao.buscar(dem.getTipo())); //ok
            setCtipo(dem.getTipo());
            CbProcedimento.setSelectedIndex(proc.buscar(dem.getTipoproc()));//ok
            CbDelegSolicitante.setSelectedIndex(deldao.buscar(dem.getDelegRequisitante()));//ok
            CbDelegLaudo.setSelectedIndex(deldao.buscar(dem.getDelegLaudo()));//ok
            CbDocumento.setSelectedIndex(docdao.buscar(dem.getTipodoc()));
            CbProcedimento.setSelectedIndex(proc.buscar(dem.getTipoproc()));//ok
            CbDelegado.setSelectedIndex(delta.buscar(dem.getDelegado()));
            EdDtdocumento.setText(dem.getDtdocumento());
            EdDtEntrega.setText(dem.getDtEntrega());
            EdDtRecebidoIC.setText(dem.getDtrecebimento());
            EdProcedimento.setText(dem.getProcedimento());
            EdObservacao.setText(dem.getObservacao());
            RbAtendimento.setSelected(dem.getAtendimento());
            RbCobranca.setSelected(dem.isCobranca());
            //EdLacre.setText(dem.getLacre() + "");
            if (dem.getConcluido()) {//Se getconcluido for verdadeiro é informação técnica
                RbIt.setSelected(true);
            } else {
                RbLaudo.setSelected(true);
            }
            int cont1 = 1;
            for (Objeto d : odao.readForDesc(TelaInicial.getCoddemanda())) {
                if (d.getObjeto().length() > 71) {
                    EdObjetos.setText(EdObjetos.getText() + ("Obj. " + ("0" + (cont1)).substring(("0" + (cont1)).length() - 2, ("0" + (cont1)).length()) + " - " + d.getQuantidade() + "  " + d.getObjeto()).substring(0, 70) + "...\n");
                } else {
                    EdObjetos.setText(EdObjetos.getText() + "Obj. " + ("0" + (cont1)).substring(("0" + (cont1)).length() - 2, ("0" + (cont1)).length()) + " - " + d.getQuantidade() + "  " + d.getObjeto() + "\n");
                }
                cont1++;
            }
            for (Veiculos v : vdao.listar(TelaInicial.getCoddemanda())) {
                EdObjetos.setText(EdObjetos.getText() + v.getPlaca() + " - " + v.getDescricao().substring(0, 70) + "...\n");
            }

        }
        DefaultTableModel modelo2 = (DefaultTableModel) tabpergunta2.getModel();
        modelo2.setNumRows(0);
        ModPerguntaDao pergdao = new ModPerguntaDao();
        int ord = 1;
        for (Perguntas p2 : pergdao.perguntademanda()) {
            modelo2.addRow(new Object[]{
                ord++,
                p2.getDescpergunta(),
                p2.getResposta()

            });
        }
        //System.o.println("pergunta 2 - " + ord);
        modelo2.setNumRows(ord - 1);
    }

    public void preenchercb() {
        TipoDAO tipdao = new TipoDAO();
        CbTipo.removeAllItems();
        CbDelegado.removeAllItems();
        CbDelegSolicitante.removeAllItems();
        CbDelegLaudo.removeAllItems();
        CbDocumento.removeAllItems();
        CbProcedimento.removeAllItems();

        CbTipo.setEditable(true);
        CbDelegado.setEditable(true);
        CbDelegSolicitante.setEditable(true);
        CbDelegLaudo.setEditable(true);
        CbDocumento.setEditable(true);
        CbProcedimento.setEditable(true);
        CbTipo.addItem("");
        for (Tipo tip : tipdao.read(setor)) {
            CbTipo.addItem(tip.getDescricao() + " (" + tip.getHistorico() + ")");
        }
        DelegaciaDAO ddao = new DelegaciaDAO();

        CbDelegSolicitante.addItem("");
        CbDelegLaudo.addItem("");
        for (Delegacia d : ddao.read()) {
            CbDelegSolicitante.addItem(d.getNomedelegacia());
            CbDelegLaudo.addItem(d.getNomedelegacia());
        };
        CbDelegado.removeAllItems();
        CbDelegado.addItem("");
        model.DAO.DelegadoDAO delta = new model.DAO.DelegadoDAO();
        for (Delegado Dt : delta.read()) {
            CbDelegado.addItem(Dt.getNomeDelegado());
        }

        DocumentoDAO docdao = new DocumentoDAO();
        CbDocumento.addItem("");

        for (Documento d : docdao.read()) {
            CbDocumento.addItem(d.getNomedocumento());
        }

        CbProcedimento.addItem("");
        ProcedimentoDAO procproc = new ProcedimentoDAO();
        for (Procedimento Pr : procproc.read()) {
            CbProcedimento.addItem(Pr.getNomeprocedimento());
        }
    }

    public void tabelainicial() {
        tamanho_colunas();
        TipoDAO tipdao = new TipoDAO();
        //BtLaudo.setVisible(false);
        EdDemanda.setFocusable(true);
        jPanel3.setVisible(false);

        DefaultTableModel modelo = (DefaultTableModel) tabdemanda.getModel();
        modelo.setNumRows(0);
        DemandaDAO dao = new DemandaDAO();
        int cont = 0;
        if (!ch10.getState()) {
            for (Demanda d : dao.listainical(CodUsuario)) {
                cont++;
                String dema = d.getDtEntrega();
                modelo.addRow(new Object[]{
                    d.getDemanda(),
                    d.getDesctipo(),
                    d.getEndereco(),
                    d.getNomedelegado(),
                    d.getNomedelegacia(),
                    d.getDtrecebimento(),
                    cont
                });
                if (cont == 1) {
                    if (EdDemanda.getText().equals("")) {
                        EdDemanda.setText(d.getDemanda());
                    }

                }
            }
        } else {
            Calendar cal = GregorianCalendar.getInstance();
            int anoatual = cal.get(Calendar.YEAR);
            int qtdade = 15;
            try {
                for (Demanda d : dao.buscartabela(qtdade, anoatual)) {
                    String dema = d.getDtEntrega();
                    if (cont++ <= qtdade) {
                        modelo.addRow(new Object[]{
                            d.getDemanda(),
                            d.getDesctipo(),
                            d.getEndereco(),
                            d.getNomedelegado(),
                            d.getNomedelegacia(),
                            d.getDtdocumento(),
                            cont
                        });
                        if (cont == 1) {
                            if (EdDemanda.getText().equals("")) {
                                EdDemanda.setText(d.getDemanda());
                            }
                        }
                    }
                }
            } catch (SQLException ex) {
                Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
            }
        }

    }

    ;
          
    
    public void lertabela(String dem) {
        DefaultTableModel modelo = (DefaultTableModel) tabdemanda.getModel();
        modelo.setNumRows(0);
        DemandaDAO dao = new DemandaDAO();
        for (Demanda d : dao.BuscaDema(dem)) {
            String dema = d.getDtEntrega();
            if (d.getConcluido() == true) {
                dema = "??/??/????";
            }
            int cont = 1;

            modelo.addRow(new Object[]{
                d.getDemanda(),
                d.getDesctipo(),
                d.getEndereco(),
                d.getBairro(),
                d.getHrAtendimento(),
                d.getDocumento(),
                d.getProcedimento(),
                d.getDtdocumento(),
                dema,
                cont++
            });
            tamanho_colunas();
        }

    }

    private void gravar() {
        try {
            DemandaDAO demdao = new DemandaDAO();
            DelegadoDAO ddel = new DelegadoDAO();
            model.DAO.DelegaciaDAO degcia = new DelegaciaDAO();
            DocumentoDAO docdao = new DocumentoDAO();
            ProcedimentoDAO procdao = new ProcedimentoDAO();
            Demanda d = new Demanda();
            TipoDAO tdao = new TipoDAO();
            DescricaoDAO descDao = new DescricaoDAO();
            funcao f = new funcao();
            TipoDAO tip = new TipoDAO();
            List<RelTipoItem> relacao;
            RelTipoItem TItem = new RelTipoItem();
            Descricao desc = new Descricao();
            RelTipoItemDAO rel = new RelTipoItemDAO();
            String nome = CbTipo.getSelectedItem().toString();
            String nome2 = nome.substring(nome.indexOf("(") + 1, nome.indexOf(")"));
            nome = CbTipo.getSelectedItem().toString().substring(0, nome.indexOf(" ("));

            if (rel.lertipo(tip.buscartipo(nome, nome2).getCodTipo()).size() < 1) {
                funcao.aviso("Não existem itens para este tipo de demanda");
                try {
                    Ftipo dialog = new Ftipo(new javax.swing.JFrame(), true);
                    dialog.setLocationRelativeTo(null);
                    dialog.setVisible(true);
                } catch (SQLException ex) {
                    Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
                }
            }

            /*01*/ d.setDemanda(EdDemanda.getText());    // "Demanda, //
            /*03*/ d.setTipo(tdao.buscartipo(nome, nome2).getCodTipo());
            /*04*/ d.setDelegado(ddel.buscarnome(CbDelegado.getSelectedItem().toString()));  //.buscar(CbDelegado.getSelectedIndex()));   // "Delegado, "     //
            /*05*/ d.setDelegRequisitante(degcia.buscarnome(CbDelegSolicitante.getSelectedItem().toString()));//  + "DelegRequisitante, "   //
            /*06*/ d.setDelegLaudo(degcia.buscarnome(CbDelegLaudo.getSelectedItem().toString()));//    + "DelegLaudo, "  //
            /*07*/ d.setEndereco(EdEndereco.getText());//    + "Endereco, "    //
            /*10*/ d.setTipodoc(docdao.buscarnome(CbDocumento.getSelectedItem().toString()));  //    + "Tipodoc, //
            /*11*/ d.setDocumento(EdDocumento.getText());    //    + "Documento, "    //
            /*12*/ d.setTipoproc(procdao.buscarnome(CbProcedimento.getSelectedItem().toString())); //"Procedimento, " //
            /*13*/ d.setProcedimento(EdProcedimento.getText());       //    + "Procedimento, " //
            /*14*/ d.setDtdocumento(EdDtdocumento.getText());    //    + "Dtdocumento, "//
            /*15*/ d.setHrAtendimento(null); //    + "Hrdocumento, "//
            /*16*/ d.setDtatendimento(EdDtPericia.getText()); //    + "DtAtendimento, "//
            /*17*/ d.setDtEntrega(EdDtEntrega.getText()); //    + "DtFinaldizacao, "//
            /*18*/ d.setDtrecebimento(EdDtRecebidoIC.getText());//
            /*19*/ d.setMatricula(CodUsuario);  //    //
            /*20*/ d.setObservacao(EdObservacao.getText());
            d.setConcluido(RbIt.isSelected());
            d.setEmatendimento(RbAtendimento.isSelected());
            d.setCobranca(RbCobranca.isSelected());
            funcao.processarDiretorios(EdDtEntrega.getText(), EdDtPericia.getText());
            demdao.atualizar(d);
            Integer od = 1;

            if (laudo != d.getConcluido() || tipoatual != tdao.buscartipo(nome, nome2).getCodTipo()) {
                descDao.apagar(d);
                if (!RbLaudo.isSelected()) {
                    TItem.setCoddemanda(EdDemanda.getText());
                    TItem.setCodTipo(d.getTipo());
                    TItem.setCoditem(900);
                    TItem.setNumitem(900);
                    TItem.setNumerador("1.");
                    TItem.setEditavel(true);
                    TItem.setOrdem(1);
                    descDao.incluiritem(TItem);
                } else {
                    for (RelTipoItem t : rel.lertipo(tip.buscartipo(nome, nome2).getCodTipo())) {
                        TItem.setCoddemanda(EdDemanda.getText());
                        TItem.setCodTipo(t.getCodTipo());
                        TItem.setCoditem(t.getCoditem());
                        TItem.setNumitem(t.getNumitem());
                        TItem.setNumerador(t.getNumerador());
                        TItem.setEditavel(t.isEditavel());
                        TItem.setOrdem(++od);
                        descDao.incluiritem(TItem);

                        if (t.isEditavel()) {
                            desc.setDemanda(EdDemanda.getText());
                            desc.setTipo(t.getNumitem());
                            desc.setOrdem(od++);
                            descDao.gravar(desc);
                        }
                        if (t.getNumitem() > 499 & t.getNumitem() < 550) {
                            BtObjeto.setVisible(true);
                        }
                    }
                }
            }

            for (RelTipoItem t : rel.leritem2(Coddemanda)) {
                if ((t.getCodTipo() > 499) && (t.getCodTipo() < 550)) {
                    BtObjeto.setVisible(true);
                }
                if ((t.getCodTipo() > 249) && (t.getCodTipo() < 300)) { // veiculos
                    DefaultTableModel modelov = (DefaultTableModel) tbveiculo.getModel();
                    modelov.setNumRows(0);
                    VeiculosDAO dao = new VeiculosDAO();
                    pont = 1;
                    String plc = "";
                    for (Veiculos v : dao.listar(Coddemanda)) {
                        if (plc != v.getPlaca().intern()) {
                            plc = v.getPlaca();
                            modelov.addRow(new Object[]{
                                "V" + pont++,
                                v.getTipo() + " " + v.getDescricao() + ", placa " + v.getPlaca()
                            });
                        }
                    }

                }
            }

        } catch (Exception ex) {
            Logger.getLogger(TelaInicial.class.getName()).log(Level.SEVERE, null, ex);
        }
        try {
            preencher();
        } catch (Exception e) {
            System.out.println("");
        }
    }

    private void tamanho_colunas() {
        //BtNovo.setAutoscrolls(false);
        //BtNovo.setSize(100,26);

        DefaultTableCellRenderer rendererCentro = new DefaultTableCellRenderer();
        rendererCentro.setHorizontalAlignment(SwingConstants.CENTER);

        DefaultTableCellRenderer rendererDireita = new DefaultTableCellRenderer();
        rendererDireita.setHorizontalAlignment(SwingConstants.RIGHT);

        DefaultTableCellRenderer rendererEsquerda = new DefaultTableCellRenderer();
        rendererEsquerda.setHorizontalAlignment(SwingConstants.LEFT);

        JTableHeader header = tabdemanda.getTableHeader();
        header.setPreferredSize(new Dimension(0, 20));   // define a largura do cabeçalho
        TableColumnModel modeloDaColuna = tabdemanda.getColumnModel();

        modeloDaColuna.getColumn(0).setCellRenderer(rendererEsquerda);
        modeloDaColuna.getColumn(1).setCellRenderer(rendererEsquerda);
        modeloDaColuna.getColumn(2).setCellRenderer(rendererEsquerda);
        modeloDaColuna.getColumn(3).setCellRenderer(rendererEsquerda);
        modeloDaColuna.getColumn(4).setCellRenderer(rendererEsquerda);
        modeloDaColuna.getColumn(5).setCellRenderer(rendererCentro);
        modeloDaColuna.getColumn(6).setCellRenderer(rendererCentro);
        modeloDaColuna.getColumn(0).setMaxWidth(90);
        modeloDaColuna.getColumn(1).setMaxWidth(270);
        modeloDaColuna.getColumn(2).setMaxWidth(330);
        modeloDaColuna.getColumn(3).setMaxWidth(230);
        modeloDaColuna.getColumn(4).setMaxWidth(310);
        modeloDaColuna.getColumn(5).setMaxWidth(80);
        modeloDaColuna.getColumn(6).setMaxWidth(30);
        TableColumnModel modeloDaColuna2 = tabpergunta2.getColumnModel();

        modeloDaColuna2.getColumn(0).setCellRenderer(rendererEsquerda);
        modeloDaColuna2.getColumn(1).setCellRenderer(rendererEsquerda);
        modeloDaColuna2.getColumn(2).setCellRenderer(rendererEsquerda);
        modeloDaColuna.getColumn(3).setCellRenderer(rendererEsquerda);

        modeloDaColuna2.getColumn(0).setMaxWidth(50);
        modeloDaColuna2.getColumn(1).setMaxWidth(650);
        modeloDaColuna2.getColumn(2).setMaxWidth(650);

    }


    // Variables declaration - do not modify//GEN-BEGIN:variables
    private javax.swing.JButton BtLaudo;
    private javax.swing.JButton BtObjeto;
    private javax.swing.JButton BtVeiculo;
    private javax.swing.JButton Btgravar;
    private javax.swing.JComboBox<Object> CbDelegLaudo;
    private javax.swing.JComboBox<Object> CbDelegSolicitante;
    private javax.swing.JComboBox<Object> CbDelegado;
    private javax.swing.JComboBox<Object> CbDocumento;
    private javax.swing.JComboBox<Object> CbProcedimento;
    private javax.swing.JComboBox<Object> CbTipo;
    private java.awt.TextField EdDemanda;
    private javax.swing.JTextPane EdDescricao;
    private java.awt.TextField EdDocumento;
    private javax.swing.JFormattedTextField EdDtEntrega;
    private javax.swing.JFormattedTextField EdDtPericia;
    private javax.swing.JFormattedTextField EdDtRecebidoIC;
    private javax.swing.JFormattedTextField EdDtdocumento;
    private javax.swing.JTextArea EdEndereco;
    private javax.swing.JTextArea EdObjetos;
    private javax.swing.JTextArea EdObservacao;
    private java.awt.TextField EdProcedimento;
    private javax.swing.JRadioButton RbAtendimento;
    private javax.swing.JRadioButton RbCobranca;
    private javax.swing.JRadioButton RbErrata;
    private javax.swing.JRadioButton RbIt;
    private javax.swing.JRadioButton RbLaudo;
    private javax.swing.JRadioButton Rd1;
    private javax.swing.JRadioButton Rd10;
    private javax.swing.JRadioButton Rd11;
    private javax.swing.JRadioButton Rd12;
    private javax.swing.JRadioButton Rd13;
    private javax.swing.JRadioButton Rd14;
    private javax.swing.JRadioButton Rd15;
    private javax.swing.JRadioButton Rd16;
    private javax.swing.JRadioButton Rd2;
    private javax.swing.JRadioButton Rd3;
    private javax.swing.JRadioButton Rd4;
    private javax.swing.JRadioButton Rd5;
    private javax.swing.JRadioButton Rd6;
    private javax.swing.JRadioButton Rd7;
    private javax.swing.JRadioButton Rd8;
    private javax.swing.JRadioButton Rd9;
    private javax.swing.JTabbedPane TabLaudo;
    private javax.swing.ButtonGroup bg1;
    private javax.swing.JButton btAlterarItem;
    private javax.swing.JButton btdiretorio;
    private javax.swing.JButton btdiretorio1;
    private javax.swing.JButton btlocalizar;
    private javax.swing.JButton btpergunta;
    private javax.swing.ButtonGroup buttonGroup1;
    private javax.swing.ButtonGroup buttonGroup2;
    private javax.swing.ButtonGroup buttonGroup3;
    private java.awt.Checkbox ch10;
    private javax.swing.JButton jButton1;
    private javax.swing.JMenu jMenu1;
    private javax.swing.JMenu jMenu2;
    private javax.swing.JMenu jMenu3;
    private javax.swing.JMenu jMenu4;
    private javax.swing.JMenu jMenu6;
    private javax.swing.JMenuBar jMenuBar1;
    private javax.swing.JMenuBar jMenuBar2;
    private javax.swing.JMenuItem jMenuItem1;
    private javax.swing.JMenuItem jMenuItem2;
    private javax.swing.JMenuItem jMenuItem3;
    private javax.swing.JMenuItem jMenuItem4;
    private javax.swing.JMenuItem jMenuItem5;
    private javax.swing.JMenuItem jMenuItem6;
    private javax.swing.JMenuItem jMenuItem7;
    private javax.swing.JMenuItem jMenuItem8;
    private javax.swing.JMenuItem jMenuItem9;
    private javax.swing.JPanel jPanel01;
    private javax.swing.JPanel jPanel2;
    private javax.swing.JPanel jPanel3;
    private javax.swing.JPanel jPanel4;
    private javax.swing.JPanel jPanel5;
    private javax.swing.JPanel jPanel6;
    private javax.swing.JPanel jPanel7;
    private javax.swing.JPanel jPanel8;
    private javax.swing.JPanel jPanel9;
    private javax.swing.JScrollPane jScrollPane1;
    private javax.swing.JScrollPane jScrollPane2;
    private javax.swing.JScrollPane jScrollPane3;
    private javax.swing.JScrollPane jScrollPane4;
    private javax.swing.JScrollPane jScrollPane5;
    private javax.swing.JScrollPane jScrollPane7;
    private javax.swing.JScrollPane jScrollPane8;
    private java.awt.Label label15;
    private java.awt.Label label16;
    private java.awt.Label label17;
    private java.awt.Label label18;
    private java.awt.Label label19;
    private java.awt.Label label2;
    private java.awt.Label label22;
    private java.awt.Label label30;
    private java.awt.Label label31;
    private java.awt.Label label32;
    private java.awt.Label label33;
    private java.awt.Label label37;
    private java.awt.Label label38;
    private java.awt.Label label39;
    private java.awt.Label label4;
    private java.awt.Label label40;
    private java.awt.Panel panel1;
    private javax.swing.JTable tabdemanda;
    private javax.swing.JTable tabpergunta2;
    private javax.swing.JTable tbveiculo;
    // End of variables declaration//GEN-END:variables
private String removerAcentos(String str) {
        if (str == null) {
            return "";
        }
        // Normaliza a string para a forma NFD (decompõe caracteres acentuados)
        String nfdNormalizedString = java.text.Normalizer.normalize(str, java.text.Normalizer.Form.NFD);
        // Usa regex para remover todos os caracteres que não pertencem à tabela base (os acentos)
        java.util.regex.Pattern pattern = java.util.regex.Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
        return pattern.matcher(nfdNormalizedString).replaceAll("").toLowerCase();
    }

    private void configurarAutoCompletar(JComboBox<Object> combo) {
// 1. Criar uma lista com os itens originais para busca
        java.util.List<String> itensOriginais = new java.util.ArrayList<>();
        for (int i = 0; i < combo.getItemCount(); i++) {
            // Converte o item para String de forma segura
            Object item = combo.getItemAt(i);
            itensOriginais.add(item != null ? item.toString() : "");
        }

        combo.setEditable(true);
        javax.swing.JTextField editor = (javax.swing.JTextField) combo.getEditor().getEditorComponent();

        editor.addKeyListener(new java.awt.event.KeyAdapter() {
            @Override
            public void keyReleased(java.awt.event.KeyEvent evt) {
                if (evt.getKeyCode() == java.awt.event.KeyEvent.VK_UP
                        || evt.getKeyCode() == java.awt.event.KeyEvent.VK_DOWN
                        || evt.getKeyCode() == java.awt.event.KeyEvent.VK_ENTER) {
                    return;
                }

                String texto = editor.getText();
                // Crie o modelo como DefaultComboBoxModel<Object> para evitar o erro de conversão
                javax.swing.DefaultComboBoxModel<Object> model = new javax.swing.DefaultComboBoxModel<>();

                for (String item : itensOriginais) {
                    if (removerAcentos(item.toLowerCase()).contains(removerAcentos(texto.toLowerCase()))) {
                        model.addElement(item);
                    }
                }

                combo.setModel(model); // Agora o tipo coincidirá
                editor.setText(texto);
                if (model.getSize() > 0) {
                    combo.setPopupVisible(true);
                }
            }
        });
    }

}
